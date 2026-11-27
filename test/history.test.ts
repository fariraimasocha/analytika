import { describe, expect, it, vi } from 'vitest';
import type { Env, Site } from '../src/worker/env';
import { stepHistory, WINDOW_MS } from '../src/worker/history';

/** A database with optional imported DataFast history that records the progress written back. */
function fakeEnv(lastImportedDay: string | null = null) {
  const writes: unknown[][] = [];
  const DB = {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => ({
        first: async () => ({ last: lastImportedDay }),
        run: async () => (sql.startsWith('UPDATE') && writes.push(args), {}),
      }),
    }),
  };
  return { env: { DB } as unknown as Env, writes };
}
const site = { id: 's1', timezone: 'UTC' } as Site;

describe('payment history import', () => {
  it('walks back a month at a time and stops once the provider has nothing older', async () => {
    const start = Date.UTC(2026, 5, 1);
    const firstSale = start - 2.5 * WINDOW_MS;
    const pulled: [number, number][] = [];
    const src = {
      pull: vi.fn(async (a: number, b: number) => (pulled.push([a, b]), b > firstSale ? 3 : 0)),
      anyBefore: vi.fn(async (t: number) => t > firstSale),
      refundsSince: vi.fn(async () => 0),
    };
    const { env, writes } = fakeEnv();
    const r = await stepHistory(env, site, 'stripe', start, src);
    // Three months hold sales; the fourth is empty and nothing is older, so it's done.
    expect(pulled).toEqual([0, 1, 2, 3].map((i) => [start - (i + 1) * WINDOW_MS, start - i * WINDOW_MS]));
    expect(r).toEqual({ imported: 9, done: true });
    expect(writes.at(-1)).toEqual([0, 's1']);
    expect(src.refundsSince).toHaveBeenCalledWith(0);
  });

  it('keeps going past a quiet month when older sales exist, and saves where it got to', async () => {
    const start = Date.UTC(2026, 5, 1);
    const src = { pull: vi.fn(async () => 0), anyBefore: vi.fn(async () => true), refundsSince: vi.fn(async () => 0) };
    const { env, writes } = fakeEnv();
    const r = await stepHistory(env, site, 'dodo', start, src);
    expect(r.done).toBe(false);
    expect(writes.at(-1)).toEqual([start - 4 * WINDOW_MS, 's1']);
    // The next run continues from there.
    const again = await stepHistory(env, { ...site, dodo_history_before: start - 4 * WINDOW_MS }, 'dodo', start, src);
    expect(src.pull).toHaveBeenLastCalledWith(start - 8 * WINDOW_MS, start - 7 * WINDOW_MS);
    expect(again.done).toBe(false);
    expect(src.refundsSince).not.toHaveBeenCalled();
  });

  it('never imports into days that hold DataFast history, which would count revenue twice', async () => {
    const start = Date.UTC(2026, 5, 1);
    const { env, writes } = fakeEnv('2026-05-20'); // imported through 20 May
    const src = { pull: vi.fn(async () => 1), anyBefore: vi.fn(async () => true), refundsSince: vi.fn(async () => 0) };
    const r = await stepHistory(env, site, 'polar', start, src);
    expect(src.pull).toHaveBeenCalledTimes(1);
    expect(src.pull).toHaveBeenCalledWith(Date.UTC(2026, 4, 21), start);
    expect(r.done).toBe(true);
    expect(writes.at(-1)).toEqual([0, 's1']);
  });

  it('does nothing once everything is imported', async () => {
    const { env } = fakeEnv();
    const src = { pull: vi.fn(), anyBefore: vi.fn(), refundsSince: vi.fn() };
    expect(await stepHistory(env, { ...site, polar_history_before: 0 }, 'polar', Date.now(), src)).toEqual({ imported: 0, done: true });
    expect(src.pull).not.toHaveBeenCalled();
  });
});
