interface AirSenseMarkProps {
  className?: string;
}

/**
 * AirSense brand mark — a sensing-wave glyph.
 * A fixed observation point emitting concentric signal arcs.
 */
export function AirSenseMark({ className = 'w-6 h-6' }: AirSenseMarkProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="7" cy="17" r="2.1" fill="currentColor" />
      <path d="M7 12A5 5 0 0 1 12 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.42" />
      <path d="M7 8A9 9 0 0 1 16 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.68" />
      <path d="M7 4A13 13 0 0 1 20 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Sidebar brand mark — atmosphere observation glyph.
 * An atmospheric boundary, a clean-air lens, and a central sensing point.
 */
export function AirSenseSidebarMark({ className = 'w-4 h-4' }: AirSenseMarkProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" opacity="0.35" />
      <path d="M6 12 Q 12 5 18 12" opacity="0.65" />
      <path d="M6 12 Q 12 19 18 12" opacity="0.65" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

interface AirSenseLogoProps {
  size?: 'sm' | 'md';
  region?: boolean;
  onClick?: () => void;
  /** Optional override of the rendered mark (sidebar uses a dedicated mark). */
  mark?: (props: { className?: string }) => JSX.Element;
}

/** Full lockup: mark + wordmark (+ optional region tag). */
export function AirSenseLogo({ size = 'md', region = true, onClick, mark: Mark = AirSenseMark }: AirSenseLogoProps) {
  const isSm = size === 'sm';
  return (
    <span
      className={`inline-flex items-center gap-2.5 group ${onClick ? 'cursor-pointer' : ''}`}
      onClick={onClick}
    >
      <span
        className={`grid place-items-center rounded-lg bg-gradient-to-br from-[var(--color-primary-bg)] via-[var(--color-primary-text)] to-[var(--color-primary-bg)] text-white shadow-[0_2px_10px_rgba(124,156,197,0.25)] transition-transform duration-200 group-hover:scale-105 ${
          isSm ? 'w-7 h-7' : 'w-8 h-8'
        }`}
      >
        <Mark className={isSm ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
      </span>
      <span className="flex items-baseline gap-2">
        <span className={`font-display font-bold tracking-tight bg-gradient-to-r from-[var(--color-text)] to-[var(--color-text-secondary)] bg-clip-text ${isSm ? 'text-sm' : 'text-[15px]'}`}>
          AirSense
        </span>
        {region && (
          <span className="mono-label uppercase text-[10px] px-1.5 py-0.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 font-semibold hidden sm:inline">India</span>
        )}
      </span>
    </span>
  );
}