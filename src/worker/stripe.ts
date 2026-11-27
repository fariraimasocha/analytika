/**
 * Stripe through its API: the owner pastes a restricted key and the Worker pulls the account's paid Checkout
 * Sessions, paid subscription invoices and refunds every 10 minutes (cron) and on "Sync now", then its older
 * history (history.ts). Payments are built by the same code as the webhook (payments.ts), so one that arrives both
 * ways is one row, and a Stripe account that sells for several sites only lands on the right one.
 *
 * Permissions needed (read): Checkout Sessions, Invoices, Charges and Refunds.
 */
import type { Env, Site } from './env';
import { forgetSite } from './env';
import { historyFloor, stepHistory } from './history';
import { decryptSecret } from './lib/crypto';
import { recordPayment, recordStripeRefund, stripeInvoicePayment, stripeSessionPayment, type PaymentInput } from './payments';

export class StripeError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Params = Record<string, string | number | undefined>;

async function stripe(env: Env, key: string, path: string, params: Params = {}) {
  // STRIPE_API_BASE exists only so local tests can point at a stand-in server.
  const url = new URL((env.STRIPE_API_BASE || 'https://api.stripe.com') + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.append(k, String(v));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  if (res.ok) return res.json<any>();
  const body = await res.json<any>().catch(() => null);
  const msg = body?.error?.message as string | undefined;
  if (res.status === 401) throw new StripeError(401, 'Stripe rejected this key. Paste a secret or restricted key (sk_… or rk_…) that has not been revoked.');
  if (res.status === 403) throw new StripeError(403, 'This key lacks a permission it needs. Give it read access to Checkout Sessions, Invoices, Charges and Refunds.');
  if (res.status === 429) throw new StripeError(429, 'Stripe is rate-limiting requests right now; the next sync will catch up.');
  throw new StripeError(res.status, `Stripe answered ${res.status}${msg ? `: ${msg.slice(0, 200)}` : ''}`);
}

export const stripeMode = (key: string) => (/^(sk|rk)_test_/.test(key) ? 'test' : 'live');

/** Check a pasted key can read what the sync needs. The account name is a nicety: a restricted key may not read it. */
export async function checkStripeKey(env: Env, key: string): Promise<{ mode: 'live' | 'test'; accountName: string | null }> {
  if (!/^(sk|rk)_(live|test)_/.test(key)) throw new StripeError(400, 'Paste a Stripe secret or restricted key: it starts sk_live_, rk_live_ (or _test_).');
  await stripe(env, key, '/v1/checkout/sessions', { limit: 1 });
  await stripe(env, key, '/v1/invoices', { limit: 1 });
  await stripe(env, key, '/v1/refunds', { limit: 1 });
  const account = await stripe(env, key, '/v1/account').catch(() => null);
  return { mode: stripeMode(key), accountName: account?.settings?.dashboard?.display_name || account?.business_profile?.name || null };
}

export async function storedStripeKey(env: Env, site: Site): Promise<string | null> {
  return site.stripe_api_key ? decryptSecret(env.SESSION_SECRET, site.stripe_api_key) : null;
}

const PAGE = 100;
const MAX_PAGES = 20;
const OVERLAP_MS = 2 * 3_600_000; // each run re-reads the last 2 hours, so anything listed late is never missed
const FIRST_SYNC_MS = 90 * 86_400_000; // the first sync reaches back 90 days; history.ts imports anything older

/** Every item of a list created in [from, to), newest first, following Stripe's cursor. */
async function each(env: Env, key: string, path: string, params: Params, from: number, to: number | undefined, fn: (o: Record<string, any>) => Promise<void>) {
  let after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const r = await stripe(env, key, path, {
      ...params,
      limit: PAGE,
      'created[gte]': Math.floor(from / 1000),
      'created[lt]': to === undefined ? undefined : Math.floor(to / 1000),
      starting_after: after,
    });
    const items = (r?.data ?? []) as Record<string, any>[];
    for (const o of items) await fn(o);
    if (!r?.has_more || !items.length) break;
    after = String(items[items.length - 1].id);
  }
}

/** Paid sessions, paid subscription invoices and refunds created in [from, to). Returns how many payments were new. */
async function pull(env: Env, site: Site, key: string, from: number, to?: number) {
  let recorded = 0;
  const record = async (p: PaymentInput | null) => {
    if (!p || !(p.amount > 0)) return;
    const known = await env.DB.prepare('SELECT 1 FROM payments WHERE id = ? AND site_id = ?').bind(p.id, site.id).first();
    await recordPayment(env.DB, site, p); // also fills in what an earlier record lacked
    if (!known) recorded++;
  };
  await each(env, key, '/v1/checkout/sessions', { status: 'complete' }, from, to, async (o) => record(await stripeSessionPayment(env.DB, site, o)));
  await each(env, key, '/v1/invoices', { status: 'paid' }, from, to, async (o) => record(await stripeInvoicePayment(env.DB, site, o)));
  await refunds(env, site, key, from, to);
  return recorded;
}

/** Succeeded refunds created in [from, to), recorded against the payment they refund. */
async function refunds(env: Env, site: Site, key: string, from: number, to?: number) {
  let n = 0;
  await each(env, key, '/v1/refunds', { 'expand[]': 'data.charge' }, from, to, async (r) => {
    if (r.status === 'succeeded' && r.charge && typeof r.charge === 'object' && (await recordStripeRefund(env.DB, site, r.charge, (Number(r.created) || Date.now() / 1000) * 1000))) n++;
  });
  return n;
}

/** Pull new payments and refunds, then (`late`: the 10-minute sync and "Sync now") a few months of older history. */
export async function syncStripe(env: Env, site: Site, { late = false }: { late?: boolean } = {}): Promise<{ payments: number }> {
  const started = Date.now();
  const setStatus = (error: string | null, synced: boolean) =>
    env.DB.prepare(`UPDATE sites SET stripe_sync_error = ?${synced ? ', stripe_synced_at = ?' : ''} WHERE id = ?`)
      .bind(...(synced ? [error, started, site.id] : [error, site.id]))
      .run()
      .then(() => forgetSite(site.id));
  try {
    const key = await storedStripeKey(env, site);
    if (!key) throw new StripeError(400, 'The saved Stripe key can no longer be read (the server secret changed). Paste the key again.');
    const start = Math.max(await historyFloor(env, site), started - FIRST_SYNC_MS);
    const recent = site.stripe_synced_at ? Math.max(start, site.stripe_synced_at - OVERLAP_MS) : start;
    let payments = await pull(env, site, key, recent);
    if (late) {
      payments += (
        await stepHistory(env, site, 'stripe', start, {
          pull: (a, b) => pull(env, site, key, a, b),
          anyBefore: async (t) => {
            const lt = Math.floor(t / 1000);
            const [s, i] = await Promise.all([
              stripe(env, key, '/v1/checkout/sessions', { limit: 1, 'created[lt]': lt }),
              stripe(env, key, '/v1/invoices', { limit: 1, 'created[lt]': lt }),
            ]);
            return (s?.data ?? []).length + (i?.data ?? []).length > 0;
          },
          refundsSince: (floor) => refunds(env, site, key, floor),
        })
      ).imported;
    }
    await setStatus(null, true);
    return { payments };
  } catch (e) {
    await setStatus((e as Error).message.slice(0, 300), false);
    throw e;
  }
}

/** The cron: every site with a Stripe key, one after another. One site's failure doesn't stop the rest. */
export async function syncAllStripe(env: Env) {
  const sites = await env.DB.prepare('SELECT * FROM sites WHERE stripe_api_key IS NOT NULL').all<Site>();
  for (const site of sites.results) {
    try {
      await syncStripe(env, site, { late: true });
    } catch {
      // Already recorded on the site row, where the settings page shows it.
    }
  }
}
