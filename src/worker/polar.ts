/**
 * Polar through its API: the owner pastes an Organization Access Token (Polar → Settings → Access Tokens) and the
 * Worker pulls that organization's paid orders and succeeded refunds every 10 minutes (cron in wrangler.jsonc) and
 * on "Sync now". A token belongs to one organization, so unlike Dodo there is no brand to pick. Orders land
 * through the same code as every other payment (payments.ts), and recording is idempotent by order id.
 *
 * Scopes needed: orders:read and refunds:read (organizations:read only adds the organization's name).
 * The visitor comes from the order's metadata: ml_visitor_id set on a checkout session, or the reference_id the
 * tracking script adds to Polar checkout links (ml_<vid>__<sid>), which Polar copies onto the order.
 */
import type { Env, Site } from './env';
import { forgetSite } from './env';
import { refundInSiteCurrency } from './fx';
import { decryptSecret } from './lib/crypto';
import { stepHistory } from './history';
import { recordPayment, type PaymentInput } from './payments';

const HOSTS = { live: 'https://api.polar.sh', sandbox: 'https://sandbox-api.polar.sh' } as const;
export type PolarMode = keyof typeof HOSTS;

export class PolarError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Params = Record<string, string | number | boolean | (string | number)[] | undefined>;

async function polar(env: Env, key: string, mode: PolarMode, path: string, params: Params = {}) {
  // POLAR_API_BASE exists only so local tests can point at a stand-in server.
  const url = new URL((env.POLAR_API_BASE || HOSTS[mode]) + path);
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) url.searchParams.append(k, String(one));
  }
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' } });
  if (res.ok) return res.json<any>();
  const body = await res.text().catch(() => '');
  if (res.status === 401) throw new PolarError(401, 'Polar rejected this token. Paste an Organization Access Token (it starts polar_oat_) that has not expired.');
  if (res.status === 403) throw new PolarError(403, 'This token lacks a scope it needs. Create one with orders:read and refunds:read.');
  if (res.status === 429) throw new PolarError(429, 'Polar is rate-limiting requests right now; the next sync will catch up.');
  throw new PolarError(res.status, `Polar answered ${res.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
}

/**
 * Check a pasted token: which host it belongs to (production first, then sandbox) and the organization's name.
 * The name is a nicety: a token without organizations:read still connects.
 */
export async function checkToken(env: Env, key: string): Promise<{ mode: PolarMode; orgName: string | null }> {
  let mode: PolarMode = 'live';
  try {
    await polar(env, key, mode, '/v1/orders/', { limit: 1 });
  } catch (e) {
    if (!(e instanceof PolarError && e.status === 401)) throw e;
    mode = 'sandbox';
    await polar(env, key, mode, '/v1/orders/', { limit: 1 }).catch((e2) => {
      throw e2 instanceof PolarError && e2.status === 401 ? e : e2;
    });
  }
  const org = await polar(env, key, mode, '/v1/organizations/', { limit: 1 }).catch(() => null);
  return { mode, orgName: org?.items?.[0]?.name ?? null };
}

export async function storedPolarKey(env: Env, site: Site): Promise<string | null> {
  return site.polar_api_key ? decryptSecret(env.SESSION_SECRET, site.polar_api_key) : null;
}

const str = (v: unknown) => (typeof v === 'string' && v ? v : null);

/** A Polar order (an item from `GET /v1/orders/`) as a payment record. Polar amounts are cents and include tax. */
export function polarPaymentInput(data: Record<string, any>, ts: number): PaymentInput {
  const customer = (data.customer ?? {}) as Record<string, unknown>;
  const meta = { ...(customer.metadata as object), ...(data.metadata as object) } as Record<string, unknown>;
  const ref = /^ml_([\w-]+?)__([\w-]+)$/.exec(str(meta.reference_id) ?? '');
  return {
    id: String(data.id),
    provider: 'polar',
    ts,
    amount: Number(data.total_amount) || 0,
    kind: 'payment',
    currency: String(data.currency ?? 'usd').toUpperCase(),
    visitorId: str(meta.ml_visitor_id) ?? ref?.[1] ?? null,
    sessionId: str(meta.ml_session_id) ?? ref?.[2] ?? null,
    customerId: str(data.customer_id) ?? str(customer.id),
    email: str(customer.email)?.toLowerCase() ?? null,
    name: str(customer.name),
    subscriptionId: str(data.subscription_id),
    checkoutId: str(data.checkout_id),
    productId: str(data.product_id),
    renewal: data.billing_reason === 'subscription_cycle' || data.billing_reason === 'subscription_meter_cycle',
  };
}

/** A Polar refund (amount and tax_amount in cents) against the order it refunds. False when this site never recorded that order. */
export async function recordPolarRefund(db: D1Database, site: Site, data: Record<string, any>, ts: number): Promise<boolean> {
  const original = await db.prepare('SELECT * FROM payments WHERE id = ? AND site_id = ?').bind(String(data.order_id), site.id).first<any>();
  if (!original) return false;
  // The order's total includes tax, so the refund counts its tax too.
  const refunded = (Number(data.amount) || 0) + (Number(data.tax_amount) || 0);
  const money = await refundInSiteCurrency(db, site.currency, { amount: refunded, currency: String(data.currency ?? original.currency), ts }, original);
  await db
    .prepare(
      `INSERT OR IGNORE INTO payments (id, site_id, provider, ts, amount, kind, currency, visitor_id, session_id, customer_id, email, name, original_amount, original_currency)
       VALUES (?, ?, 'polar', ?, ?, 'refund', ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      String(data.id),
      site.id,
      ts,
      -Math.abs(money.amount),
      money.currency,
      original.visitor_id ?? null,
      original.session_id ?? null,
      original.customer_id ?? null,
      original.email ?? null,
      original.name ?? null,
      money.original_amount === null ? null : -Math.abs(money.original_amount),
      money.original_currency,
    )
    .run();
  return true;
}

const PAGE = 100;
const MAX_PAGES = 20;
const OVERLAP_MS = 2 * 3_600_000; // each run re-reads the last 2 hours, so an order listed late is never missed
/** A renewal order is created, then charged; a failed card is retried for days. Late runs look back this far. */
const LATE_MS = 7 * 86_400_000;

interface Pull {
  env: Env;
  site: Site;
  key: string;
  mode: PolarMode;
  started: number;
}

async function pullOrders({ env, site, key, mode, started }: Pull, after: string, strict: boolean, before?: string) {
  let recorded = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await polar(env, key, mode, '/v1/orders/', {
      status: ['paid', 'partially_refunded', 'refunded'],
      created_after: after,
      created_before: before,
      sorting: 'created_at',
      limit: PAGE,
      page,
    });
    const items = (r?.items ?? []) as Record<string, any>[];
    const ids = items.map((o) => String(o.id));
    const known = new Set<string>();
    if (ids.length) {
      const rows = await env.DB.prepare(`SELECT id FROM payments WHERE site_id = ? AND id IN (${ids.map(() => '?').join(', ')})`)
        .bind(site.id, ...ids)
        .all<{ id: string }>();
      for (const row of rows.results) known.add(row.id);
    }
    for (const o of items) {
      if (known.has(String(o.id)) || !(Number(o.total_amount) > 0)) continue;
      await recordPayment(env.DB, site, polarPaymentInput(o, Date.parse(o.created_at ?? '') || started));
      recorded++;
    }
    if (items.length < PAGE || page >= (r?.pagination?.max_page ?? page)) break;
    if (page === MAX_PAGES && strict) throw new PolarError(413, `More than ${MAX_PAGES * PAGE} orders to catch up on; the next sync continues.`);
  }
  return recorded;
}

/** Succeeded refunds created since `since`, of orders this site recorded. Polar can't filter refunds by date: read newest first and stop there. */
async function pullRefunds({ env, site, key, mode, started }: Pull, since: number) {
  let refunds = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const r = await polar(env, key, mode, '/v1/refunds/', { succeeded: true, sorting: '-created_at', limit: PAGE, page });
    const items = (r?.items ?? []) as Record<string, any>[];
    for (const data of items) {
      const ts = Date.parse(data.created_at ?? '') || started;
      if (ts < since) return refunds;
      const exists = await env.DB.prepare('SELECT 1 FROM payments WHERE id = ? AND site_id = ?').bind(String(data.id), site.id).first();
      if (!exists && (await recordPolarRefund(env.DB, site, data, ts))) refunds++;
    }
    if (items.length < PAGE) break;
  }
  return refunds;
}

/** Pull new orders and refunds for this site. Records progress or the error on the site row. */
export async function syncPolar(env: Env, site: Site, { late = false }: { late?: boolean } = {}): Promise<{ payments: number; refunds: number }> {
  const started = Date.now();
  const setStatus = (error: string | null, synced: boolean) =>
    env.DB.prepare(`UPDATE sites SET polar_sync_error = ?${synced ? ', polar_synced_at = ?' : ''} WHERE id = ?`)
      .bind(...(synced ? [error, started, site.id] : [error, site.id]))
      .run()
      .then(() => forgetSite(site.id));
  try {
    const key = await storedPolarKey(env, site);
    if (!key) throw new PolarError(400, 'The saved Polar token can no longer be read (the server secret changed). Paste the token again.');
    const mode: PolarMode = site.polar_api_mode === 'sandbox' ? 'sandbox' : 'live';
    const from = site.polar_sync_from ?? 0;
    const recent = Math.max(from, site.polar_synced_at ? site.polar_synced_at - OVERLAP_MS : 0);
    const pull: Pull = { env, site, key, mode, started };

    let payments = await pullOrders(pull, new Date(recent).toISOString(), true);
    // Orders created earlier that have been paid since. Best effort: overlaps the pass above, recorded ones are skipped.
    const lateFrom = Math.max(from, started - LATE_MS);
    if (late && lateFrom < recent) payments += await pullOrders(pull, new Date(lateFrom).toISOString(), false);

    let refunds = await pullRefunds(pull, recent);
    // Older history, a few months a run (not on the Live payments check).
    if (late) {
      const history = await stepHistory(env, site, 'polar', from || started, {
        pull: (a, b) => pullOrders(pull, new Date(a).toISOString(), false, new Date(b).toISOString()),
        anyBefore: async (t) => {
          const r = await polar(env, key, mode, '/v1/orders/', { status: ['paid', 'partially_refunded', 'refunded'], created_before: new Date(t).toISOString(), limit: 1 });
          return (r?.items ?? []).length > 0;
        },
        refundsSince: async (floor) => (refunds += await pullRefunds(pull, floor)),
      });
      payments += history.imported;
    }

    await setStatus(null, true);
    return { payments, refunds };
  } catch (e) {
    await setStatus((e as Error).message.slice(0, 300), false);
    throw e;
  }
}

/** The cron: every site with a Polar token, one after another. One site's failure doesn't stop the rest. */
export async function syncAllPolar(env: Env) {
  const sites = await env.DB.prepare('SELECT * FROM sites WHERE polar_api_key IS NOT NULL').all<Site>();
  for (const site of sites.results) {
    try {
      await syncPolar(env, site, { late: true });
    } catch {
      // Already recorded on the site row, where the settings page shows it.
    }
  }
}
