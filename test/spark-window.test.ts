import { expect, it } from 'vitest';
import { sparkWindow } from '../src/worker/stats';

const DAY = 86_400_000;
const now = Date.parse('2026-12-30T12:00:00Z');

it('knows the new presets', () => {
  expect(sparkWindow('60d', now)).toEqual({ from: now - 60 * DAY, to: now, n: 30 });
  expect(sparkWindow('12m', now)).toEqual({ from: now - 365 * DAY, to: now, n: 52 });
});

it('covers whole UTC days for a custom range, cut off at now', () => {
  const dec1 = Date.parse('2026-12-01T00:00:00Z');
  expect(sparkWindow('custom', now, { from: '2026-12-01', to: '2026-12-15' })).toEqual({ from: dec1, to: dec1 + 15 * DAY, n: 15 });
  expect(sparkWindow('custom', now, { from: '2026-12-29', to: '2027-01-05' })).toEqual({ from: now - 1.5 * DAY, to: now, n: 36 });
  expect(sparkWindow('custom', now, { from: '2025-01-01', to: '2026-12-30' }).n).toBe(60);
});

it('falls back to 30 days for a bad range', () => {
  for (const custom of [{ from: '2026-12-15', to: '2026-12-01' }, { from: 'nope', to: '2026-12-01' }, { from: '2027-02-01', to: '2027-02-02' }, {}]) {
    expect(sparkWindow('custom', now, custom)).toEqual({ from: now - 30 * DAY, to: now, n: 30 });
  }
});
