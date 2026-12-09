import { useRef } from 'react';
import type { ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  tilt?: boolean;
  beam?: boolean;
  maxTilt?: number;
  onClick?: () => void;
}

export function SpotlightCard({
  children,
  className = '',
  tilt = false,
  beam = false,
  maxTilt = 6,
  onClick,
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    el.style.setProperty('--fx-x', `${px}px`);
    el.style.setProperty('--fx-y', `${py}px`);

    if (tilt && !prefersReducedMotion()) {
      const rx = ((py / r.height) - 0.5) * -2 * maxTilt;
      const ry = ((px / r.width) - 0.5) * 2 * maxTilt;
      el.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-3px)`;
    }
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = '';
  };

  return (
    <div
      ref={ref}
      className={`fx-card ${beam ? 'fx-beam' : ''} ${className}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
