import type { ElementType } from 'react';
import { useInView } from '@/hooks/useInView';
import { stagger } from '@/lib/motion';

interface SplitTextProps {
  text: string;
  as?: ElementType;
  by?: 'char' | 'word';
  className?: string;
  stepMs?: number;
  startDelay?: number;
  from?: 'first' | 'last' | 'center';
}

export function SplitText({
  text,
  as: Tag = 'span',
  by = 'char',
  className = '',
  stepMs = 26,
  startDelay = 0,
  from = 'first',
}: SplitTextProps) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.3 });
  const units = by === 'word' ? text.split(/(\s+)/) : Array.from(text);
  const delayFor = stagger(stepMs, { start: startDelay, from, total: units.length });

  return (
    <Tag
      ref={ref}
      className={`fx-split ${inView ? 'is-in' : ''} ${className}`}
      aria-label={text}
    >
      {units.map((unit, i) => {
        if (unit === ' ' || /^\s+$/.test(unit)) {
          return <span key={i} aria-hidden="true">&nbsp;</span>;
        }
        return (
          <span
            key={i}
            aria-hidden="true"
            className={by === 'word' ? 'fx-split-word' : 'fx-split-char'}
            style={{ ['--fx-delay' as string]: `${delayFor(i)}ms` }}
          >
            {unit}
          </span>
        );
      })}
    </Tag>
  );
}
