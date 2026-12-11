import type { BreakdownRow, Kpis, Overview, Site } from './api';

export const DEMO_SITE: Site = {
  id: 'demo', name: 'Studio', domain: 'studio.example', timezone: 'UTC', currency: 'USD',
  api_key: '', dodo_webhook_secret: null, created_at: Date.UTC(2026, 7, 1),
};

// A small software business: a launch, a newsletter bump, quieter weekends and occasional purchases.
const RECENT_VISITORS = [142,158,176,421,368,215,147,129,184,203,194,162,139,118,151,183,170,156,141,124,108,193,177,159,146,132,174,161,153,87];
const RECENT_SALES = [0,4900,0,59800,0,14900,0,0,0,4900,0,0,29900,0,0,0,4900,0,0,0,14900,0,0,4900,0,0,29900,0,0,0];
type Segment = [label: string, visitors: number, revenue: number, extra?: string];
const SEGMENTS: Record<string, Segment[]> = {
  channel: [['Organic Search',34,22],['Direct',24,14],['Referral',18,31],['Organic Social',13,8],['Email',7,19],['AI',3,6],['Paid Search',1,0]],
  source: [['Google',31,20,'google.com'],['Direct/None',24,14],['GitHub',12,24,'github.com'],['X',9,6,'x.com'],['Newsletter',7,19],['Reddit',4,2,'reddit.com'],['Hacker News',4,5,'news.ycombinator.com'],['ChatGPT',3,6,'chatgpt.com'],['Bing',3,2,'bing.com'],['Other',3,2]],
  campaign: [['(none)',77,57],['launch-week',13,24],['november-newsletter',7,19],['docs-refresh',3,0]],
  keyword: [['(none)',81,72],['website analytics',8,12],['simple web analytics',6,9],['open source analytics',5,7]],
  country: [['US',38,49],['GB',13,17],['DE',10,9],['IN',9,2],['CA',7,10],['FR',6,4],['AU',5,6],['NL',4,2],['BR',3,0],['Other',5,1]],
  region: [['California',21,32,'US'],['England',13,17,'GB'],['New York',10,13,'US'],['Bavaria',8,7,'DE'],['Ontario',7,10,'CA'],['Other',41,21]],
  city: [['San Francisco',15,25,'US'],['London',13,17,'GB'],['New York',10,13,'US'],['Berlin',8,7,'DE'],['Toronto',7,10,'CA'],['Bengaluru',6,2,'IN'],['Other',41,26]],
};
export const DEMO_FILTERS: Record<string, string> = { channel:'channel', source:'source', campaign:'utm_campaign', keyword:'utm_term', country:'country', region:'region', city:'city' };
export type DemoFilter = { key: string; label: string } | null;

/** Divide integer totals without losing visitors or cents to rounding. */
function allocate(total: number, weights: number[]) {
  const sum = weights.reduce((a,b)=>a+b,0);
  if (!sum) return weights.map(()=>0);
  const exact = weights.map(w=>total*w/sum);
  const values = exact.map(Math.floor);
  const order = exact.map((v,i)=>({i, fraction:v-values[i]})).sort((a,b)=>b.fraction-a.fraction);
  for(let left=total-values.reduce((a,b)=>a+b,0), i=0;left>0;left--,i++) values[order[i % order.length].i]++;
  return values;
}

export function demoData(days: number, filter: DemoFilter = null, now = new Date()): { overview: Overview; breakdowns: Record<string, BreakdownRow[]> } {
  const dimension = filter ? Object.keys(DEMO_FILTERS).find(d=>DEMO_FILTERS[d]===filter.key) : undefined;
  const segment = dimension ? SEGMENTS[dimension].find(s=>s[0]===filter?.label) : undefined;
  const trafficShare = segment ? segment[1]/100 : 1;
  const revenueShare = segment ? segment[2]/100 : 1;
  const end = Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
  const history = Array.from({length:180},(_,i)=>{
    const recent = i>=150;
    const variation = ((i*43+17)%97)-48;
    const weekend = i%7===0 || i%7===6;
    const dailyVisitors = recent ? RECENT_VISITORS[i-150] : Math.max(40,174+variation-(weekend?46:0)+(i===127?208:0));
    const sales = recent ? RECENT_SALES[i-150] : i%11===2 ? 14900 : i%17===5 ? 29900 : i%9===3 ? 4900 : 0;
    const visitors = Math.round(dailyVisitors*trafficShare);
    const revenue = Math.round(sales*revenueShare);
    const payments = revenue ? Math.max(1,Math.round((sales===59800?2:1)*revenueShare)) : 0;
    return {bucket:new Date(end-(179-i)*86400000).toISOString().slice(0,10),visitors,pageviews:Math.round(visitors*(1.42+((i*7)%13)/20)),revenue,payments,recurring:0,renewals:0};
  });
  const series = history.slice(-days);
  const previousSeries = history.slice(-days*2,-days);
  const kpis = (points: typeof series, previous = false): Kpis => {
    const sum = (key:'visitors'|'pageviews'|'revenue'|'payments')=>points.reduce((total,p)=>total+p[key],0);
    const visitors = sum('visitors'), revenue=sum('revenue'), payments=sum('payments');
    const customers=Math.min(payments,Math.round(payments*.86));
    return {visitors,sessions:Math.round(visitors*1.12),pageviews:sum('pageviews'),bounceRate:previous ? .804 : .812,avgDuration:previous?121000:114000,revenue,payments,customers,conversionRate:visitors?customers/visitors:0,revenuePerVisitor:visitors?revenue/visitors:0};
  };
  const current = kpis(series);
  const breakdowns: Record<string,BreakdownRow[]> = {};
  for(const [dim,all] of Object.entries(SEGMENTS)) {
    const rows = dim===dimension && segment ? [segment] : all;
    const visitors = allocate(current.visitors,rows.map(r=>r[1]));
    const revenue = allocate(current.revenue,rows.map(r=>r[2]));
    const customers = allocate(current.customers,rows.map(r=>r[2]));
    breakdowns[dim] = rows.map(([label,,,extra],i)=>({label,extra:extra??null,visitors:visitors[i],revenue:revenue[i],customers:customers[i]}));
  }
  return {overview:{range:{from:end-(days-1)*86400000,to:end+86400000-1,granularity:'day'},currency:'USD',decimals:2,current,previous:kpis(previousSeries,true),online:filter?1:3,series},breakdowns};
}
