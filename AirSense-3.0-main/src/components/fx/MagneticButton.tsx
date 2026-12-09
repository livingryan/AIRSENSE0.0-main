import { useRef } from 'react';
import type { ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  strength?: number;
  onClick?: () => void;
  as?: 'button' | 'div';
  type?: 'button' | 'submit';
  ariaLabel?: string;
}

export function MagneticButton({
  children,
  className = '',
  strength = 0.32,
  onClick,
  as = 'button',
  type = 'button',
  ariaLabel,
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement & HTMLDivElement>(null);

  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
  };

  const reset = () => {
    const el = ref.current;
    if (el) el.style.transform = 'translate3d(0,0,0)';
  };

  const Tag = as as React.ElementType;

  return (
    <Tag
      ref={ref}
      type={as === 'button' ? type : undefined}
      aria-label={ariaLabel}
      className={`fx-magnetic fx-press ${className}`}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onClick={onClick}
    >
      {children}
    </Tag>
  );
}
