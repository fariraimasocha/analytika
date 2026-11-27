import { describe, expect, it } from 'vitest';
import { demoData } from '../src/dashboard/lib/demo';
const now = new Date('2026-11-27T12:00:00Z');

describe('dashboard demo data', () => {
  it.each([7,30,90])('reconciles chart totals and all breakdowns for %i days', days => {
    const {overview,breakdowns}=demoData(days,null,now);
    expect(overview.series).toHaveLength(days);
    for(const key of ['visitors','pageviews','revenue','payments'] as const) {
      expect(overview.current[key]).toBe(overview.series.reduce((n,p)=>n+p[key],0));
    }
    for(const rows of Object.values(breakdowns)) {
      for(const key of ['visitors','revenue','customers'] as const) {
        expect(rows.reduce((n,r)=>n+r[key],0)).toBe(overview.current[key]);
      }
    }
    expect(overview.current.conversionRate).toBe(overview.current.customers/overview.current.visitors);
    expect(overview.current.revenuePerVisitor).toBe(overview.current.revenue/overview.current.visitors);
  });
  it('keeps overlapping dates identical when the period changes', () => {
    const week=demoData(7,null,now).overview.series;
    expect(demoData(30,null,now).overview.series.slice(-7)).toEqual(week);
    expect(demoData(90,null,now).overview.series.slice(-7)).toEqual(week);
  });
  it('shows launch spikes, quiet days and purchases on only some days', () => {
    const {series}=demoData(30,null,now).overview;
    expect(Math.max(...series.map(p=>p.visitors))).toBeGreaterThan(2*Math.min(...series.map(p=>p.visitors)));
    expect(series.filter(p=>p.revenue===0).length).toBeGreaterThan(15);
    expect(series.some((p,i)=>i>0&&p.visitors<series[i-1].visitors)).toBe(true);
  });
  it('filters the selected segment consistently and supports zero-revenue segments', () => {
    for(const filter of [{key:'country',label:'US'},{key:'channel',label:'Paid Search'}]) {
      const {overview,breakdowns}=demoData(30,filter,now);
      const rows=breakdowns[filter.key];
      expect(rows).toHaveLength(1);
      expect(rows[0].visitors).toBe(overview.current.visitors);
      expect(rows[0].revenue).toBe(overview.current.revenue);
      expect(overview.current.visitors).toBeGreaterThan(0);
      expect(Number.isFinite(overview.current.revenuePerVisitor)).toBe(true);
    }
  });
});
