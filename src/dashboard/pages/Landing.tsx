import { DemoDashboard } from '../components/DemoDashboard';
import { Logo } from '../components/Logo';
import { ThemeToggle } from '../components/ThemeToggle';
import { BRAND } from '../lib/brand';

const REPO = 'https://github.com/fariraimasocha/analytika';
function GitHub() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.07c-3.1.67-3.76-1.31-3.76-1.31-.5-1.28-1.23-1.62-1.23-1.62-1.01-.69.08-.68.08-.68 1.12.08 1.7 1.15 1.7 1.15.99 1.7 2.6 1.21 3.24.92.1-.72.39-1.21.7-1.49-2.48-.28-5.08-1.24-5.08-5.5 0-1.21.43-2.2 1.15-2.97-.12-.28-.5-1.41.11-2.94 0 0 .94-.3 3.05 1.14a10.6 10.6 0 0 1 5.56 0c2.11-1.43 3.04-1.14 3.04-1.14.61 1.53.23 2.66.12 2.94.71.77 1.14 1.76 1.14 2.97 0 4.27-2.6 5.21-5.09 5.49.4.34.75 1.02.75 2.06v3.05c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" /></svg>;
}

export function Landing({ hosted }: { hosted: boolean }) {
  const signIn = hosted ? '/api/auth/google' : '/login';
  const error = new URLSearchParams(window.location.search).get('login_error');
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
          <div className="landing-actions"><a className="landing-primary" href={signIn}>{hosted && <img className="landing-google" src="/google.svg" width="24" height="24" alt="" />}{hosted ? 'Get started with Google' : 'Get started'}<span aria-hidden="true">→</span></a><a className="landing-demo-link" href="#demo">See the dashboard <span aria-hidden="true">↓</span></a></div>
          <div className="landing-promises"><span>✓ Simple setup</span><span>✓ Open source</span><span>✓ Your data, your insights</span></div>
          {error && <p className="landing-error" role="alert">{error} <a href={signIn}>Try Google sign-in again →</a></p>}
        </section>
        <section id="demo" className="landing-preview" aria-label="Interactive dashboard with sample data">
          <div className="landing-preview-caption"><span><span className="landing-status" /> A little clarity looks like this</span><span>Live demo · sample data · click around</span></div>
          <div className="landing-demo-browser">
            <div className="landing-demo-chrome"><span className="landing-window-dots" aria-hidden="true"><i /><i /><i /></span><span>studio.example <span className="text-stone-400">/ analytics</span></span><span className="landing-demo-badge">Demo</span></div>
            <div className="landing-live-demo"><DemoDashboard /></div>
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
