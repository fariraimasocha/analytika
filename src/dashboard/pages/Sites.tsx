import { useEffect, useState } from 'react';
import { Area, Bar, ComposedChart, ResponsiveContainer, YAxis } from 'recharts';
import { currencyDecimals } from '../../shared/currency';
import { navigate } from '../App';
import { AddSiteDialog } from '../components/AddSiteDialog';
import { ConnectAI } from '../components/ConnectAI';
import { ChevronDownIcon, Favicon, GearIcon, PlusIcon, RefreshIcon, SparkIcon } from '../components/Icons';
import { Dropdown, itemCls } from '../components/Toolbar';
import { LivePayments } from '../components/LivePayments';
import { Logo } from '../components/Logo';
import { ProfileMenu } from '../components/ProfileMenu';
import { ThemeToggle } from '../components/ThemeToggle';
import type { Site, SiteSpark } from '../lib/api';
import { fmtMoney, fmtNumber } from '../lib/format';
import { usePref } from '../lib/prefs';
import { useChartColors } from '../lib/theme';
import { useApi } from '../lib/useApi';

type Period = { value: string; label: string; phrase: string };
const PERIODS: Period[] = [
  { value: 'today', label: 'Today', phrase: 'Today' },
  { value: '24h', label: 'Last 24 hours', phrase: 'In the last 24 hours' },
  { value: '7d', label: 'Last 7 days', phrase: 'In the last 7 days' },
  { value: '30d', label: 'Last 30 days', phrase: 'In the last 30 days' },
  { value: '60d', label: 'Last 60 days', phrase: 'In the last 60 days' },
  { value: '90d', label: 'Last 90 days', phrase: 'In the last 90 days' },
  { value: '12m', label: 'Last 12 months', phrase: 'In the last 12 months' },
];
// A custom range is saved as "custom:2026-12-01:2026-12-15" (UTC days, both included).
const fmtDay = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
function parsePeriod(value: string): { period: Period; query: string; from?: string; to?: string } {
  const [kind, from, to] = value.split(':');
  if (kind === 'custom' && from && to) {
    const label = from === to ? fmtDay(from) : `${fmtDay(from)} – ${fmtDay(to)}`;
    return { period: { value, label, phrase: from === to ? `On ${label}` : `From ${fmtDay(from)} to ${fmtDay(to)}` }, query: `period=custom&from=${from}&to=${to}`, from, to };
  }
  const period = PERIODS.find((p) => p.value === value) ?? PERIODS[1];
  return { period, query: `period=${period.value}` };
}
const AUTO_REFRESH_MS = 60_000;

type Point = { visitors: number; revenue: number };
type Money = { currency: string; amount: number };
const moneyText = (list: Money[]) => list.map((r) => fmtMoney(r.amount, r.currency, currencyDecimals(r.currency), true)).join(' + ');

/**
 * The websites page. `readOnly` is what logged-out visitors see: the owner's public sites, each opening
 * that site's read-only dashboard, with no adding, settings or signing out.
 */
export function Sites({ readOnly = false }: { readOnly?: boolean }) {
  const [adding, setAdding] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [periodValue, setPeriod] = usePref('ml_sites_period', '24h');
  const [reloadKey, setReloadKey] = useState(0);
  const base = readOnly ? '/api/public' : '/api';
  const { data: sites, loading: loadingSites } = useApi<Site[]>(`${base}/sites`, reloadKey);
  const { period, query, from, to } = parsePeriod(periodValue);
  const { data: sparks, loading: loadingSparks } = useApi<SiteSpark[]>(`${base}/sites-overview?${query}`, reloadKey);
  const loading = loadingSites || loadingSparks;

  useEffect(() => {
    if (!readOnly && sites && !sites.length) setAdding(true);
  }, [sites, readOnly]);

  // Keep the numbers fresh while the page sits open, and catch up as soon as you come back to the tab.
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && setReloadKey((k) => k + 1);
    const t = setInterval(refresh, AUTO_REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const bySite = new Map(sparks?.map((s) => [s.id, s]));
  return (
    <div className="mx-auto max-w-[1120px] px-4 pb-24 sm:px-6">
      <header className="flex h-16 items-center justify-between">
        <Logo />
        <div className="flex items-center gap-1">
          {!readOnly && sites && sites.length > 0 && (
            <div className="mr-1 hidden sm:block">
              <LivePayments sites={sites} onNew={() => setReloadKey((k) => k + 1)} />
            </div>
          )}
          <ThemeToggle />
          {!readOnly && (
            <>
              <button className="btn" onClick={() => setConnecting(true)} title="Let Claude, ChatGPT or Cursor read your analytics">
                <SparkIcon size={16} /> <span className="hidden sm:inline">Connect AI</span>
              </button>
              <button className="btn-dark ml-2 whitespace-nowrap" onClick={() => setAdding(true)} aria-label="Add website">
                <PlusIcon size={16} /> <span className="hidden sm:inline">Add website</span>
              </button>
              <div className="ml-2">
                <ProfileMenu />
              </div>
            </>
          )}
        </div>
      </header>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-3 sm:mt-12">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{readOnly ? 'Websites' : 'Your websites'}</h1>
          <Summary sites={sites} sparks={sparks} period={period} />
        </div>
        {sites && sites.length > 0 && (
          <div className="flex items-center gap-1.5">
            <PeriodPicker period={period} from={from} to={to} onChange={setPeriod} />
            <button className="icon-btn" onClick={() => setReloadKey((k) => k + 1)} aria-label="Refresh" title="Refresh">
              <RefreshIcon size={17} spinning={loading} />
            </button>
          </div>
        )}
      </div>

      {sites && !sites.length ? (
        <div className="card mt-6 flex flex-col items-center px-6 py-16 text-center">
          <p className="font-medium">{readOnly ? 'Nothing is shared here yet.' : 'Add a website to start counting visits.'}</p>
          {!readOnly && (
            <>
              <p className="mt-1 text-sm text-stone-500">You'll get a one-line script to put on it.</p>
              <button className="btn-dark mt-6" onClick={() => setAdding(true)}>
                <PlusIcon size={16} /> Add your first website
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {!sites && [0, 1, 2].map((i) => <div key={i} className="card h-[172px] animate-pulse" />)}
          {sites && sites.length > 1 && <AllSitesCard sites={sites} sparks={sparks} />}
          {sites?.map((s) => (
            <SiteCard key={s.id} site={s} spark={bySite.get(s.id)} readOnly={readOnly} />
          ))}
        </div>
      )}
      {!readOnly && <AddSiteDialog open={adding} onClose={() => setAdding(false)} />}
      {!readOnly && <ConnectAI open={connecting} onClose={() => setConnecting(false)} />}
    </div>
  );
}

/** The period dropdown: preset windows, then a from/to date range. */
function PeriodPicker({ period, from, to, onChange }: { period: Period; from?: string; to?: string; onChange: (value: string) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState(from ?? '');
  const [end, setEnd] = useState(to ?? today);
  return (
    <Dropdown
      align="right"
      button={
        <button className="btn h-9" aria-label="Period">
          {period.label} <ChevronDownIcon />
        </button>
      }
    >
      {(close) => (
        <>
          {PERIODS.map((p) => (
            <button
              key={p.value}
              className={itemCls(period.value === p.value)}
              onClick={() => {
                close();
                onChange(p.value);
              }}
            >
              {p.label}
            </button>
          ))}
          <div className="my-1 border-t border-stone-100" />
          <form
            className="space-y-2 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!start || !end) return;
              close();
              onChange(`custom:${start}:${end < start ? start : end}`);
            }}
          >
            <div className="text-xs text-stone-500">Pick dates</div>
            <input type="date" aria-label="From" className="input py-1.5" max={today} value={start} onChange={(e) => setStart(e.target.value)} />
            <input type="date" aria-label="To" className="input py-1.5" max={today} value={end} onChange={(e) => setEnd(e.target.value)} />
            <button className="btn-dark w-full" disabled={!start || !end}>
              Show these dates
            </button>
          </form>
        </>
      )}
    </Dropdown>
  );
}

/** One quiet line under the title: the period's totals across every site. */
function Summary({ sites, sparks, period }: { sites: Site[] | null; sparks: SiteSpark[] | null; period: Period }) {
  if (!sites?.length || !sparks) return <div className="mt-1.5 h-5" />;
  const visitors = sparks.reduce((n, s) => n + s.visitors, 0);
  const online = sparks.reduce((n, s) => n + s.online, 0);
  return (
    <p className="mt-1 text-sm text-stone-500">
      {period.phrase}: <span className="num font-medium text-ink">{fmtNumber(visitors)}</span> {visitors === 1 ? 'visitor' : 'visitors'}
      {online > 0 && (
        <>
          {' · '}
          <span className="num font-medium text-ink">{fmtNumber(online)}</span> online now
        </>
      )}
    </p>
  );
}

/** Every site added together. Revenue is only summed within a currency. */
function AllSitesCard({ sites, sparks }: { sites: Site[]; sparks: SiteSpark[] | null }) {
  const currency = new Map(sites.map((s) => [s.id, s.currency]));
  const series = sparks?.[0]?.series.map((_, i) => ({
    visitors: sparks.reduce((n, s) => n + (s.series[i]?.visitors ?? 0), 0),
    revenue: sparks.reduce((n, s) => n + (s.series[i]?.revenue ?? 0), 0),
  }));
  const revenue = new Map<string, number>();
  for (const s of sparks ?? []) {
    const c = currency.get(s.id) ?? 'USD';
    revenue.set(c, (revenue.get(c) ?? 0) + s.revenue);
  }
  return (
    <div className="card flex flex-col p-5">
      <div className="flex h-9 items-center gap-3">
        <div className="flex -space-x-1.5">
          {sites.slice(0, 3).map((s) => (
            <span key={s.id} className="rounded-md ring-2 ring-surface">
              <Favicon domain={s.domain} size={22} />
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 truncate font-semibold">All websites</div>
        <Online n={sparks?.reduce((n, s) => n + s.online, 0) ?? 0} />
      </div>
      <Sparkline series={series} />
      <Totals visitors={sparks?.reduce((n, s) => n + s.visitors, 0)} revenue={sparks ? [...revenue].map(([c, amount]) => ({ currency: c, amount })) : undefined} />
    </div>
  );
}

function SiteCard({ site, spark, readOnly }: { site: Site; spark?: SiteSpark; readOnly: boolean }) {
  return (
    <div className="card group relative flex flex-col p-5 transition-[border-color,box-shadow] hover:border-stone-300 hover:shadow-md">
      <div className="flex h-9 items-center gap-3">
        <Favicon domain={site.domain} size={22} />
        <button
          className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-visitors"
          onClick={() => navigate(`/site/${site.id}`)}
        >
          <span className="block truncate font-semibold leading-tight">{site.name}</span>
          <span className="block truncate text-xs text-stone-500">{site.domain}</span>
        </button>
        <Online n={spark?.online ?? 0} />
        {!readOnly && (
          <button
            onClick={() => navigate(`/site/${site.id}/settings`)}
            className="icon-btn relative z-10 -mr-2 h-8 w-8 sm:hidden sm:group-hover:inline-flex sm:focus-visible:inline-flex"
            title="Settings"
            aria-label={`Settings for ${site.name}`}
          >
            <GearIcon size={16} />
          </button>
        )}
      </div>
      <Sparkline series={spark?.series} />
      <Totals visitors={spark?.visitors} revenue={spark ? [{ currency: site.currency, amount: spark.revenue }] : undefined} />
    </div>
  );
}

function Online({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-emerald-700" title={`${n} on the site right now`}>
      <span className="h-2 w-2 animate-pulse rounded-full bg-live" />
      {fmtNumber(n)}
    </span>
  );
}

// Morph the line between periods when a filter is clicked; still for reduced-motion users.
const anim = {
  isAnimationActive: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  animationDuration: 600,
  animationEasing: 'ease-out' as const,
};

/** Same height in every card, quiet or busy, so the grid lines up. */
function Sparkline({ series }: { series?: Point[] }) {
  const c = useChartColors();
  if (!series) return <div className="mt-3 h-14 animate-pulse rounded-lg bg-stone-100" />;
  // Nothing in the period: a quiet baseline, not a solid line that reads like data.
  if (!series.some((p) => p.visitors || p.revenue)) {
    return (
      <div className="mt-3 flex h-14 items-end pb-0.5" aria-hidden="true">
        <div className="w-full border-t border-dashed border-stone-300" />
      </div>
    );
  }
  return (
    <div className="mt-3 h-14">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={series} margin={{ top: 4, right: 0, bottom: 2, left: 0 }}>
          <defs>
            <linearGradient id={`spark-${c.theme}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c.visitors} stopOpacity={0.22} />
              <stop offset="100%" stopColor={c.visitors} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis yAxisId="v" hide domain={[0, (max: number) => Math.max(4, max)]} />
          {/* Payments sit low and soft under the line: present at a glance, never louder than the traffic. */}
          <YAxis yAxisId="r" hide domain={[0, (max: number) => Math.max(1, max * 2.5)]} />
          <Bar yAxisId="r" dataKey="revenue" fill={c.revenue} fillOpacity={0.9} radius={[3, 3, 1, 1]} maxBarSize={10} minPointSize={0} {...anim} />
          <Area yAxisId="v" type="basis" dataKey="visitors" stroke={c.visitors} strokeWidth={1.75} strokeLinecap="round" fill={`url(#spark-${c.theme})`} {...anim} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function Totals({ visitors, revenue }: { visitors?: number; revenue?: Money[] }) {
  const paid = revenue?.filter((r) => r.amount !== 0) ?? [];
  return (
    <div className="mt-2 text-sm text-stone-500">
      <span className="num font-semibold text-ink">{visitors === undefined ? '—' : fmtNumber(visitors)}</span> visitors
      {' · '}
      <span className={`num font-semibold ${paid.length ? 'text-revenueInk' : 'text-ink'}`}>
        {revenue === undefined ? '—' : paid.length ? moneyText(paid) : fmtMoney(0, revenue[0]?.currency ?? 'USD', 0)}
      </span>{' '}
      revenue
    </div>
  );
}
