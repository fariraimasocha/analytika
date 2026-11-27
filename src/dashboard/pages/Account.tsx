import { useState, type ReactNode } from 'react';
import { useMe } from '../App';
import { BackButton } from '../components/BackButton';
import { CodeBlock, CopyField } from '../components/CodeBlock';
import { ConnectAI } from '../components/ConnectAI';
import { LogOutIcon, SparkIcon } from '../components/Icons';
import { SecurityPanel } from '../components/SecurityPanel';
import { api } from '../lib/api';

const GOOGLE_CONSOLE = 'https://console.cloud.google.com/apis/credentials';

/** /account: who's signed in, how, Google sign-in, connected AI apps and sign-in security. */
export function Account() {
  const { me } = useMe();
  const [connecting, setConnecting] = useState(false);
  const user = me.user;
  const name = user?.name || user?.email || 'Owner';
  const origin = window.location.origin;

  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.dispatchEvent(new Event('ml:logout'));
  }

  return (
    <div className="mx-auto max-w-[720px] px-4 pb-24 pt-6 sm:px-6">
      <BackButton to="/" label="Websites" className="btn-ghost -ml-2" />
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Account</h1>

      <Section title="Profile">
        <div className="flex items-center gap-4">
          {user?.avatar ? (
            <img src={user.avatar} alt="" className="h-14 w-14 rounded-full" referrerPolicy="no-referrer" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-visitorsSoft text-xl font-semibold text-visitors">{name[0]?.toUpperCase()}</span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-semibold">{name}</div>
            <div className="truncate text-sm text-stone-500">{me.hosted ? user?.email : 'Signed in with the owner password'}</div>
          </div>
          <button className="btn" onClick={signOut}>
            <LogOutIcon /> Sign out
          </button>
        </div>
      </Section>

      <Section
        title="Google sign-in"
        aside={
          me.hosted ? (
            <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-live" /> Connected
            </span>
          ) : (
            <span className="text-sm text-stone-500">Not set up</span>
          )
        }
      >
        {me.hosted ? (
          <p className="text-sm text-stone-500">
            You sign in with Google as <b className="text-ink">{user?.email}</b>.
            {user?.admin ? ' This account owns every website created before Google sign-in was turned on.' : ''}
          </p>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-stone-500">
              Google sign-in is switched on by giving this server your Google OAuth client. The secret can't be entered here: it's stored as an encrypted
              Cloudflare secret, set from your computer. Once it's set, you sign in with Google instead of the password and keep all your websites.
            </p>
            <ol className="mt-6 space-y-6 text-sm">
              <Step n={1} title="In Google Cloud, add this authorized redirect URI to your OAuth client:">
                <CopyField value={`${origin}/api/auth/google/callback`} />
                <a className="mt-2 inline-block font-medium text-visitors hover:underline" href={GOOGLE_CONSOLE} target="_blank" rel="noreferrer">
                  Open Google Cloud credentials ↗
                </a>
              </Step>
              <Step n={2} title="From the project folder, give the Worker the client and your email. Use the Google account you'll sign in with:">
                <CodeBlock label="Terminal">{`npx wrangler secret put GOOGLE_CLIENT_ID -c wrangler.production.jsonc
npx wrangler secret put GOOGLE_CLIENT_SECRET -c wrangler.production.jsonc
npx wrangler secret put ADMIN_EMAILS -c wrangler.production.jsonc`}</CodeBlock>
                <p className="mt-2 text-stone-500">Each one asks for its value. It takes effect at once, and the owner password stops working.</p>
              </Step>
              <Step n={3} title="Reload this page and sign in with Google. Your websites move to that account.">
                {null}
              </Step>
            </ol>
          </>
        )}
      </Section>

      <Section title="AI apps" aside={<button className="btn" onClick={() => setConnecting(true)}><SparkIcon size={16} /> Connect AI</button>}>
        <p className="text-sm text-stone-500">Let Claude, ChatGPT or Cursor read your analytics. Access is read-only, and every connected app is listed there to disconnect.</p>
      </Section>

      {user?.admin && (
        <div className="mt-12">
          <SecurityPanel />
        </div>
      )}
      <ConnectAI open={connecting} onClose={() => setConnecting(false)} />
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="card mt-6 p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-stone-200 text-xs text-stone-500">{n}</span>
      <div className="min-w-0 flex-1">
        <p className="mb-2 font-medium">{title}</p>
        {children}
      </div>
    </li>
  );
}
