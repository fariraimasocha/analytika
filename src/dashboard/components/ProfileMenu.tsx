import { useEffect, useRef, useState } from 'react';
import { navigate, useMe } from '../App';
import { api } from '../lib/api';
import { LogOutIcon } from './Icons';

const UserIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

/** Who's signed in, how, and the ways out: sign out here or on every device. */
export function ProfileMenu() {
  const { me } = useMe();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const user = me.user;

  useEffect(() => {
    if (!open) return setConfirming(false);
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  async function signOut(everywhere: boolean) {
    setBusy(true);
    await api(everywhere ? '/api/auth/logout-all' : '/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.dispatchEvent(new Event('ml:logout'));
  }

  const name = user?.name || user?.email || 'Owner';
  const initial = name.trim()[0]?.toUpperCase() ?? 'O';
  const face = (size: string) =>
    user?.avatar ? (
      <img src={user.avatar} alt="" className={`${size} rounded-full`} referrerPolicy="no-referrer" />
    ) : (
      <span className={`${size} flex items-center justify-center rounded-full bg-visitorsSoft text-sm font-semibold text-visitors`}>{initial}</span>
    );

  return (
    <div className="relative" ref={ref}>
      <button className="flex h-9 items-center rounded-full p-0.5 transition-shadow hover:ring-2 hover:ring-stone-200" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label="Your profile">
        {face('h-8 w-8')}
      </button>
      {open && (
        <div role="menu" className="pop oa-rise absolute right-0 top-11 z-50 w-72 p-1.5 text-sm">
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            {face('h-10 w-10')}
            <div className="min-w-0">
              <div className="truncate font-semibold">{name}</div>
              <div className="truncate text-xs text-stone-500">{me.hosted ? user?.email : 'Signed in with the owner password'}</div>
            </div>
          </div>

          <div className="border-t border-stone-100 pt-1">
            <button role="menuitem" className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left hover:bg-stone-100" onClick={() => navigate('/account')}>
              <span className="flex items-center gap-2.5">
                <UserIcon /> Account
              </span>
              <span className="flex items-center gap-1.5 text-xs text-stone-500">
                <img src="/google.svg" width="12" height="12" alt="" />
                {me.hosted ? 'Connected' : 'Set up Google'}
              </span>
            </button>
          </div>

          <div className="mt-1 border-t border-stone-100 pt-1">
            <button role="menuitem" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-stone-100 disabled:opacity-50" disabled={busy} onClick={() => signOut(false)}>
              <LogOutIcon /> Sign out
            </button>
            {user?.admin &&
              (confirming ? (
                <div className="rounded-md bg-red-50 px-2.5 py-2 text-xs text-red-700">
                  Signs out every device and disconnects AI apps.
                  <div className="mt-2 flex gap-2">
                    <button className="inline-flex h-7 items-center rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50" disabled={busy} onClick={() => signOut(true)}>
                      Sign out everywhere
                    </button>
                    <button className="btn h-7 px-2.5 text-xs" onClick={() => setConfirming(false)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button role="menuitem" className="w-full rounded-md px-2.5 py-2 text-left text-stone-500 hover:bg-stone-100 hover:text-ink" onClick={() => setConfirming(true)}>
                  Sign out on every device…
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
