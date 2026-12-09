import type { ElementType, ReactNode } from 'react';
import { useInView } from '@/hooks/useInView';

type RevealVariant = 'up' | 'left' | 'right' | 'scale' | 'clip';

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  variant?: RevealVariant;
  delay?: number;
  className?: string;
  threshold?: number;
  once?: boolean;
}

const VARIANT_CLASS: Record<RevealVariant, string> = {
  up: '',
  left: 'fx-reveal-left',
  right: 'fx-reveal-right',
  scale: 'fx-reveal-scale',
  clip: 'fx-reveal-clip',
};

export function Reveal({
  children,
  as: Tag = 'div',
  variant = 'up',
  delay = 0,
  className = '',
  threshold = 0.18,
  once = true,
}: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold, once });

  return (
    <Tag
      ref={ref}
      className={`fx-reveal ${VARIANT_CLASS[variant]} ${inView ? 'is-in' : ''} ${className}`}
      style={{ ['--fx-delay' as string]: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}
