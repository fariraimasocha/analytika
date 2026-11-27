import { useState } from 'react';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { BRAND } from '../lib/brand';

const REPO = 'https://github.com/fariraimasocha/analytika';
const SOURCES = [['Google', '3,842', 89], ['Direct', '2,610', 65], ['GitHub', '1,486', 43], ['X / Twitter', '926', 28], ['Reddit', '584', 18]] as const;
const PAGES = [['/', '4,286', 92], ['/blog', '2,134', 63], ['/docs', '1,742', 48], ['/changelog', '835', 29], ['/about', '451', 17]] as const;
const SERIES = [[50, 65, 56, 90, 72, 104, 88, 127, 115, 155, 138, 174, 150, 193, 171, 214, 196, 239, 217, 260, 235, 282, 256, 305, 284, 320, 302, 350], [70, 110, 80, 160, 120, 150, 210, 140, 190, 170, 250, 210, 180, 240, 200, 260, 220, 290, 230, 270, 310, 260, 320, 280, 340, 300, 360, 330]];

function GitHub() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.07c-3.1.67-3.76-1.31-3.76-1.31-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.15 1.7 1.15.99 1.7 2.6 1.21 3.24.92.1-.72.39-1.21.7-1.49-2.48-.28-5.08-1.24-5.08-5.5 0-1.21.43-2.2 1.15-2.97-.12-.28-.5-1.41.11-2.94 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.56 0c2.11-1.43 3.04-1.14 3.04-1.14.61 1.53.23 2.66.12 2.94.71.77 1.14 1.76 1.14 2.97 0 4.27-2.6 5.21-5.09 5.49.4.34.75 1.02.75 2.06v3.05c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" /></svg>;
}

export function Landing({ hosted }: { hosted: boolean }) {
  const [period, setPeriod] = useState(0);
  const [breakdown, setBreakdown] = useState<'sources' | 'pages'>('sources');
  const signIn = hosted ? '/api/auth/google' : '/login';
  const error = new URLSearchParams(window.location.search).get('login_error');
  const points = SERIES[period].map((v, i) => `${i * 1000 / 27},${225 - v * .53}`).join(' ');
  return (
    <div className="landing">
      <a href="#main" className="landing-skip">Skip to content</a>
      <header className="landing-nav">
        <a href="/" aria-label={`${BRAND} home`}><Logo /></a>
        <nav aria-label="Main navigation">
          <a className="landing-nav-detail" href="#features">Features</a>
          <a href={REPO} target="_blank" rel="noreferrer" className="landing-github" aria-label="View Analytika on GitHub"><GitHub /><span>GitHub</span></a>
          <ThemeToggle />
          <a className="btn-dark" href={signIn}>Sign in <span aria-hidden="true">↗</span></a>
        </nav>
      </header>
      <main id="main">
        <section className="landing-hero">
          <a href={REPO} target="_blank" rel="noreferrer" className="landing-eyebrow"><span className="landing-status" /> Open source. Yours to explore. <span aria-hidden="true">↗</span></a>
          <h1>Less guessing.<br />More <span>understanding.</span></h1>
          <p>Know who visits, where they come from, and what makes them stay. Simple website analytics that turn a little clarity into your next big move.</p>
          <div className="landing-actions"><a className="landing-primary" href={signIn}>{hosted && <img className="landing-google" src="/google.svg" width="24" height="24" alt="" />}{hosted ? 'Get started with Google' : 'Get started'}<span aria-hidden="true">→</span></a><a className="landing-demo-link" href="#demo">Explore the demo <span aria-hidden="true">↓</span></a></div>
          <div className="landing-promises"><span>✓ Simple setup</span><span>✓ Open source</span><span>✓ Your data, your insights</span></div>
          {error && <p className="landing-error" role="alert">{error} <a href={signIn}>Try Google sign-in again →</a></p>}
        </section>
        <section id="demo" className="landing-preview" aria-label="Interactive analytics preview with sample data">
          <div className="landing-preview-caption"><span><span className="landing-status" /> A little clarity looks like this</span><span>Interactive preview · sample data</span></div>
          <div className="landing-dashboard">
            <div className="landing-dashboard-nav"><div className="flex items-center gap-3"><span className="landing-site-icon">a</span><div><strong>acme.com</strong><span className="landing-demo-label">Demo website</span></div></div><div className="flex items-center gap-4"><span className="landing-online"><span className="landing-status" />12 online</span><div className="tabs" aria-label="Demo date range">{['Last 30 days', 'Last 7 days'].map((label, i) => <button type="button" key={label} onClick={() => setPeriod(i)} aria-pressed={period === i} className={`tab ${period === i ? 'tab-active' : ''}`}>{label}</button>)}</div></div></div>
            <div className="landing-stats">{[['Visitors', period ? '3,284' : '12,846', '24.8%'], ['Pageviews', period ? '5,912' : '28,392', '18.6%'], ['Bounce rate', period ? '31.2%' : '34.6%', '4.2%'], ['Visit duration', period ? '2m 41s' : '2m 18s', '12.3%']].map(([label, value, change], i) => <div key={label}><span>{label}</span><strong className={i === 0 ? 'text-visitors' : ''}>{value}</strong><small>{i === 2 ? '↘' : '↗'} {change} <span>vs. previous period</span></small></div>)}</div>
            <div className="landing-chart"><div className="landing-chart-grid" /><svg viewBox="0 0 1000 230" preserveAspectRatio="none" role="img" aria-label={`Sample visitors over the last ${period ? '7' : '30'} days, trending upward`}><polygon points={`0,230 ${points} 1000,230`} fill="rgb(var(--visitors) / .08)" /><polyline points={points} fill="none" stroke="rgb(var(--visitors))" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg><div className="landing-chart-dates"><span>{period ? 'Nov 21' : 'Oct 29'}</span><span>{period ? 'Nov 23' : 'Nov 7'}</span><span>{period ? 'Nov 25' : 'Nov 17'}</span><span>Nov 27</span></div></div>
            <div className="landing-breakdowns"><div><div className="landing-breakdown-head"><div className="flex gap-5">{(['sources', 'pages'] as const).map(tab => <button type="button" className={breakdown === tab ? 'is-selected' : ''} aria-pressed={breakdown === tab} onClick={() => setBreakdown(tab)} key={tab}>{tab === 'sources' ? 'Top sources' : 'Top pages'}</button>)}</div><span>Visitors</span></div>{(breakdown === 'sources' ? SOURCES : PAGES).map(([name, value, width]) => <div key={name} className="landing-bar-row"><div style={{ width: `${width}%` }} /><span>{name}</span><strong>{value}</strong></div>)}</div><div><div className="landing-breakdown-head"><strong>Where your visitors are</strong><span>Visitors</span></div>{[['🇺🇸', 'United States', '4,218', 88], ['🇬🇧', 'United Kingdom', '1,836', 55], ['🇩🇪', 'Germany', '1,204', 40], ['🇮🇳', 'India', '986', 31], ['🇨🇦', 'Canada', '742', 23]].map(([flag, name, value, width]) => <div key={name} className="landing-bar-row landing-country"><div style={{ width: `${width}%` }} /><span><span aria-hidden="true">{flag}</span> {name}</span><strong>{value}</strong></div>)}</div></div>
          </div>
        </section>
        <section id="features" className="landing-features">
          <div className="landing-section-intro"><span className="landing-kicker">THE SIGNAL, WITHOUT THE NOISE</span><h2>Your website has a story.<br />See the whole picture.</h2><p>From the first visit to the moment it clicks. Everything you need to understand your audience, in one place.</p></div>
          <div className="landing-feature-list">{[['01', 'See what brings people in.', 'Discover your top sources, campaigns, pages, and countries. Put your energy into the channels that are working.'], ['02', 'Understand what happens next.', 'Follow visitor journeys and track the goals that matter to your website. See where people engage and where they leave.'], ['03', 'Catch the moment, live.', 'Watch activity as it happens. Explore live visitors and see the response to your latest launch, post, or update.']].map(([n, title, text]) => <article key={n}><span>{n}</span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
        </section>
        <section className="landing-setup" id="how-it-works"><div><span className="landing-kicker">SMALL SCRIPT. BIG PICTURE.</span><h2>One script.<br />A fresh perspective.</h2><p>Add your website, drop in the tracking script, and let the insights come to you.</p><a className="landing-demo-link" href={`${REPO}#readme`} target="_blank" rel="noreferrer">Read the setup guide <span aria-hidden="true">↗</span></a></div><div className="landing-code"><div><span className="landing-status" /> Your website <span>index.html</span></div><pre><code><span className="text-stone-500">{'<!-- A little insight goes a long way. -->'}</span>{'\n<script\n  defer\n  src="https://your-analytics.com/js/script.js"\n  data-website-id="your-site-id"\n></script>'}</code></pre><p>Works wherever you can add a script.</p></div></section>
        <section className="landing-final"><span className="landing-kicker">MAKE YOUR NEXT MOVE A CLEARER ONE</span><h2>Meet your audience.<br />Find your momentum.</h2><a className="landing-primary" href={signIn}>{hosted && <img className="landing-google" src="/google.svg" width="24" height="24" alt="" />}{hosted ? 'Get started with Google' : 'Get started'} <span aria-hidden="true">→</span></a><a className="landing-source-link" href={REPO} target="_blank" rel="noreferrer"><GitHub /> Explore the source on GitHub ↗</a></section>
      </main>
      <footer className="landing-footer"><Logo small /><p>Less noise. More insight.</p><a href={REPO} target="_blank" rel="noreferrer">Built in the open ↗</a><span>© {new Date().getFullYear()} {BRAND}</span></footer>
    </div>
  );
}
