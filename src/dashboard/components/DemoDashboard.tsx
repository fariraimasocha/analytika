import { useMemo, useState } from 'react';
import { DEMO_SITE as SITE, demoData, type DemoFilter } from '../lib/demo';
import { Mark } from './Logo';
import { DashContext, type Dash } from '../lib/context';
import { fmtMoney } from '../lib/format';
import { OverviewCard } from './OverviewCard';
import { Panel } from './Panel';

/**
 * The real dashboard components on the landing page, fed sample data instead of the API: hover the chart, switch
 * tabs, change the period, click a row to filter. Nothing is fetched. All numbers are made up and labelled so.
 */
const PERIODS = [
  ['7d', '7 days', 7],
  ['30d', '30 days', 30],
  ['90d', '90 days', 90],
] as const;

export function DemoDashboard() {
  const [period, setPeriod] = useState<(typeof PERIODS)[number][0]>('30d');
  const [filter, setFilter] = useState<DemoFilter>(null);
  const days = PERIODS.find((p) => p[0] === period)![2];

  const { overview, breakdowns } = useMemo(() => demoData(days, filter), [days, filter]);
  const dash: Dash = {
    site: SITE, base: '', readOnly: true,
    q: { period, filters: filter ? { [filter.key]: filter.label } : {} },
    reloadKey: 0, decimals: 2,
    money: (minor, compact) => fmtMoney(minor, 'USD', 2, compact),
    addFilter: (key, label) => setFilter({ key, label }),
    openVisitor: () => {}, demo: breakdowns, preferencePrefix: 'demo:',
  };

  return (
    <DashContext.Provider value={dash}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto flex items-center gap-2 text-lg font-semibold tracking-tight"><Mark size={24} />{SITE.domain}</span>
        <span className="flex items-center gap-1.5 text-xs text-stone-500"><span className="h-1.5 w-1.5 rounded-full bg-live" />{overview.online} online</span>
        {filter && (
          <button className="btn text-xs" onClick={() => setFilter(null)} aria-label={`Remove filter ${filter.label}`}>
            {filter.key === 'country' ? new Intl.DisplayNames(['en'], { type: 'region' }).of(filter.label) : filter.label} <span aria-hidden="true">×</span>
          </button>
        )}
        <div className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-sm" role="tablist" aria-label="Period">
          {PERIODS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={period === id} className={`rounded-md px-3 py-1 transition-colors ${period === id ? 'tab-active' : 'text-stone-500 hover:text-stone-900'}`} onClick={() => setPeriod(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <OverviewCard data={overview} />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Panel tabs={[{ label: 'Referrer', dim: 'source', filter: 'source' }, { label: 'Channel', dim: 'channel', filter: 'channel' }, { label: 'Campaign', dim: 'campaign', filter: 'utm_campaign' }, { label: 'Keyword', dim: 'keyword', filter: 'utm_term' }]} />
        <Panel tabs={[{ label: 'Country', dim: 'country', filter: 'country' }, { label: 'Region', dim: 'region', filter: 'region' }, { label: 'City', dim: 'city', filter: 'city' }]} />
      </div>
    </DashContext.Provider>
  );
}
