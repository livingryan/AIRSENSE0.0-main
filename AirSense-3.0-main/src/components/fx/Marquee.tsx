import type { ReactNode } from 'react';

interface MarqueeProps {
  children: ReactNode;
  speed?: number;
  reverse?: boolean;
  gap?: string;
  className?: string;
}

export function Marquee({
  children,
  speed = 42,
  reverse = false,
  gap = '2.5rem',
  className = '',
}: MarqueeProps) {
  return (
    <div
      className={`fx-marquee ${className}`}
      aria-hidden="true"
      style={{
        ['--fx-speed' as string]: `${speed}s`,
        ['--fx-dir' as string]: reverse ? 'reverse' : 'normal',
        ['--fx-gap' as string]: gap,
      }}
    >
      <div className="fx-marquee-track">{children}</div>
      <div className="fx-marquee-track">{children}</div>
    </div>
  );
}
