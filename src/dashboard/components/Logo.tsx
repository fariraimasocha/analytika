import { BRAND } from '../lib/brand';

/** The mark: ascending bars with a visitor insight on the tallest. */
export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <rect x="4.2" y="18.2" width="6" height="9" rx="2.4" fill="currentColor" />
      <rect x="13" y="12.2" width="6" height="15" rx="2.4" fill="currentColor" />
      <rect x="21.8" y="7.6" width="6" height="19.6" rx="2.4" fill="currentColor" />
      <circle cx="24.8" cy="4" r="2.55" className="fill-revenue" />
    </svg>
  );
}

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className="flex items-center gap-2 text-ink">
      <Mark size={small ? 22 : 26} />
      <span className={`font-semibold tracking-tight ${small ? 'text-[15px]' : 'text-base'}`}>{BRAND}</span>
    </span>
  );
}
