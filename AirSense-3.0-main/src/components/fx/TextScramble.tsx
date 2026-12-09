import { useEffect, useRef, useState } from 'react';
import { useInView } from '@/hooks/useInView';
import { prefersReducedMotion } from '@/lib/motion';

const GLYPHS = '▓▒░<>/\\|=+*#@0123456789ABCDEF';

interface TextScrambleProps {
  text: string;
  className?: string;
  speed?: number;
  replayOnHover?: boolean;
}

export function TextScramble({
  text,
  className = '',
  speed = 34,
  replayOnHover = true,
}: TextScrambleProps) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.5 });
  const [output, setOutput] = useState(text);
  const timer = useRef<number | null>(null);

  const run = () => {
    if (prefersReducedMotion()) { setOutput(text); return; }
    if (timer.current) window.clearInterval(timer.current);

    let frame = 0;
    const total = text.length * 2 + 8;

    timer.current = window.setInterval(() => {
      frame += 1;
      const revealed = Math.floor((frame / total) * text.length * 1.6);
      setOutput(
        text
          .split('')
          .map((ch, i) => {
            if (ch === ' ') return ' ';
            if (i < revealed) return ch;
            return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          })
          .join('')
      );
      if (frame >= total) {
        setOutput(text);
        if (timer.current) window.clearInterval(timer.current);
      }
    }, speed);
  };

  useEffect(() => {
    if (inView) run();
    return () => { if (timer.current) window.clearInterval(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, text]);

  return (
    <span
      ref={ref}
      className={`fx-tnum ${className}`}
      onMouseEnter={replayOnHover ? run : undefined}
      aria-label={text}
    >
      {output}
    </span>
  );
}
