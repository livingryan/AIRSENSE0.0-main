import type { ReactNode } from 'react';

interface HoloPanelProps {
  label: string;
  title?: string;
  status?: 'live' | 'computing' | 'idle';
  children: ReactNode;
  className?: string;
}

export function HoloPanel({
  label,
  title,
  status = 'live',
  children,
  className = '',
}: HoloPanelProps) {
  return (
    <section className={`holo ${className}`} aria-label={title ?? label}>
      <span className="holo-corner tl" aria-hidden="true" />
      <span className="holo-corner tr" aria-hidden="true" />
      <span className="holo-corner bl" aria-hidden="true" />
      <span className="holo-corner br" aria-hidden="true" />

      <header className="holo-head">
        <span className="t-label">{label}</span>
        <span className={`holo-status holo-${status}`}>
          <span className="fx-dot" />
          {status}
        </span>
      </header>

      {title ? <h3 className="holo-title">{title}</h3> : null}
      <div className="holo-body">{children}</div>
    </section>
  );
}
