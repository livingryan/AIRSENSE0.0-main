import { useEffect, useRef, useState } from 'react';
import { useInView } from '@/hooks/useInView';
import { tween } from '@/lib/motion';

interface CountUpProps {
  value: number;
  decimals?: number;
  duration?: number;
  delay?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function CountUp({
  value,
  decimals = 0,
  duration = 1400,
  delay = 0,
  prefix = '',
  suffix = '',
  className = '',
}: CountUpProps) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.4 });
  const [display, setDisplay] = useState(0);
  const prev = useRef(0);

  useEffect(() => {
    if (!inView) return;
    const cancel = tween({
      from: prev.current,
      to: value,
      duration,
      delay,
      easing: 'outExpo',
      onUpdate: (v) => setDisplay(v),
      onComplete: () => { prev.current = value; },
    });
    return cancel;
  }, [inView, value, duration, delay]);

  return (
    <span ref={ref} className={`fx-tnum ${className}`}>
      {prefix}
      {display.toLocaleString('en-IN', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
}
