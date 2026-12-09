import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface Props {
  variant?: 'full' | 'mark';
  size?: number;
  className?: string;
  to?: string;
  ariaLabel?: string;
}

export function AirSenseLogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg
      className="aslogo-mark"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      {/* plume ribbon */}
      <path
        className="aslogo-ribbon"
        d="M6 38C14 30 14 22 24 22C34 22 34 14 42 8"
        stroke="var(--ash-fg, var(--color-text))"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* dispersion arc */}
      <path
        className="aslogo-arc"
        d="M10 40C18 34 20 28 24 28C28 28 30 22 38 16"
        stroke="var(--ash-fg, var(--color-text))"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.42"
      />
      {/* A apex strokes */}
      <path
        d="M24 10L16 40M24 10L32 40"
        stroke="var(--ash-fg, var(--color-text))"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M19 30H29"
        stroke="var(--ash-fg, var(--color-text))"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* signal node */}
      <circle
        className="aslogo-node"
        cx="24"
        cy="10"
        r="3.4"
        fill="var(--ash-crimson, var(--color-primary-bg))"
      />
      <circle
        className="aslogo-pulse"
        cx="24"
        cy="10"
        r="3.4"
        fill="none"
        stroke="var(--ash-crimson, var(--color-primary-bg))"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function AirSenseLogo({
  variant = 'full',
  size = 30,
  className = '',
  to = '/',
  ariaLabel = 'AirSense — back to home',
}: Props) {
  const { pathname } = useLocation();

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (to === '/' && pathname === '/') {
      e.preventDefault();
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    }
  };

  return (
    <Link to={to} className={`aslogo ${className}`} aria-label={ariaLabel} onClick={handleClick}>
      <AirSenseLogoMark size={size} />
      {variant === 'full' && (
        <span className="aslogo-word">
          Air<span className="aslogo-word-em">Sense</span>
        </span>
      )}
    </Link>
  );
}
