/**
 * A payment provider's whole history, not only what was paid after connecting. Connecting pulls the last 90 days
 * (each provider's sync); this then walks back a month at a time on every sync, newest months first, until the
 * provider has nothing older. Walking by date range works whatever order a provider lists things in.
 *
 * It stops where imported DataFast history ends: those days already hold DataFast's revenue as daily totals, and
 * counting the same payments again would double them.
 */
import { forgetSite, type Env, type Site } from './env';
import { tzOffset } from './lib/time';

export const WINDOW_MS = 30 * 86_400_000;
/** A few months a run keeps each sync well inside the Worker's request budget. A few years import in an hour or two. */
const WINDOWS_PER_RUN = 4;

/** The earliest time payments may be imported from: the day after imported DataFast history, or 0. */
export async function historyFloor(env: Env, site: Site): Promise<number> {
  const row = await env.DB.prepare('SELECT MAX(day) AS last FROM imported_daily WHERE site_id = ?').bind(site.id).first<{ last: string | null }>();
  if (!row?.last) return 0;
  const nextDayUtc = Date.parse(row.last + 'T00:00:00Z') + 86_400_000;
  return nextDayUtc - tzOffset(site.timezone, nextDayUtc);
}

export interface HistorySource {
  /** Record what was paid (and refunded) from `from` up to `to`. Returns how many were new. */
  pull(from: number, to: number): Promise<number>;
  /** Is anything at all older than `t`? */
  anyBefore(t: number): Promise<boolean>;
  /**
   * Once, when the last of the history is in: refunds made since `floor`. A refund is often newer than the payment
   * it refunds, so it can be read before that payment is imported, and is skipped then.
   */
  refundsSince(floor: number): Promise<number>;
}

/**
 * Import the next few months of older payments. `start` is where the provider's regular sync begins (its first
 * pull reaches back to there), so history continues from it. Progress is kept on the site row.
 */
export async function stepHistory(env: Env, site: Site, provider: 'dodo' | 'polar' | 'stripe', start: number, src: HistorySource) {
  const col = `${provider}_history_before` as const;
  let before = site[col] ?? start;
  if (before === 0) return { imported: 0, done: true };
  const floor = await historyFloor(env, site);
  let imported = 0;
  for (let i = 0; i < WINDOWS_PER_RUN && before > 0; i++) {
    if (before <= floor) {
      before = 0;
      break;
    }
    const from = Math.max(floor, before - WINDOW_MS);
    const n = await src.pull(from, before);
    imported += n;
    before = from;
    // An empty month only means a quiet month, unless nothing is older at all.
    if (before <= floor || (n === 0 && !(await src.anyBefore(before)))) before = 0;
  }
  if (before === 0) await src.refundsSince(floor);
  await env.DB.prepare(`UPDATE sites SET ${col} = ? WHERE id = ?`).bind(before, site.id).run();
  forgetSite(site.id);
  return { imported, done: before === 0 };
}
