import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';
const KEY = 'oa_theme';
const EVENT = 'oa:theme';

const current = (): Theme => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

function saved(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme) {
  document.documentElement.setAttribute('data-theme', theme);
  // The browser's own UI (the address bar on phones) follows the page.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0e1014' : '#f5f6f8');
  window.dispatchEvent(new Event(EVENT));
}

/** Once, at startup: until a theme is picked, keep following the system setting as it changes. */
export function initTheme() {
  apply(current());
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', () => !saved() && apply(media.matches ? 'dark' : 'light'));
}

let themeTransition: ViewTransition | undefined;
let transitionCleanup: ReturnType<typeof setTimeout> | undefined;

/** `from` is where the click happened: the new theme grows out of it as a circle. */
export function setTheme(theme: Theme, from?: { x: number; y: number }) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {}
  if (theme === current()) return;
  themeTransition?.skipTransition();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    apply(theme);
    return;
  }
  if (typeof document.startViewTransition === 'function') {
    themeTransition = document.startViewTransition(() => flushSync(() => apply(theme)));
    void themeTransition.finished.catch(() => {});
    const { x, y } = from ?? { x: window.innerWidth / 2, y: 0 };
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    themeTransition.ready
      .then(() =>
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
        ),
      )
      .catch(() => {});
  } else {
    // Older browsers blend theme colours only while the switch is happening.
    clearTimeout(transitionCleanup);
    document.documentElement.classList.add('theme-switching');
    void document.documentElement.offsetWidth;
    apply(theme);
    transitionCleanup = setTimeout(() => document.documentElement.classList.remove('theme-switching'), 220);
  }
}

/** The theme on screen. */
export function useTheme(): Theme {
  const [theme, set] = useState<Theme>(current);
  useEffect(() => {
    const sync = () => set(current());
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return theme;
}

const rgb = (name: string) => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()})`;

/** Chart colours for the current theme, read from the same CSS variables as the rest of the page. */
export function useChartColors() {
  const theme = useTheme();
  return useMemo(
    () => ({
      visitors: rgb('visitors'),
      revenue: rgb('revenue'),
      grid: rgb('stone-100'),
      axis: rgb('stone-400'),
      surface: rgb('surface'),
      cursor: rgb('stone-100'),
      theme,
    }),
    [theme],
  );
}
