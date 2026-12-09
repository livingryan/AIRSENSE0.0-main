import { useEffect, useRef, useState } from 'react';

interface SceneState {
  progress: number; // 0..1 across the pinned section
  active: boolean;
}

export function useScrollScene(ref: React.RefObject<HTMLElement>): SceneState {
  const [state, setState] = useState<SceneState>({ progress: 0, active: false });
  const raf = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const compute = () => {
      pending.current = false;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const total = rect.height - vh;
      const scrolled = Math.min(Math.max(-rect.top, 0), Math.max(1, total));
      const progress = reduced ? 1 : scrolled / Math.max(1, total);
      const active = rect.top <= 0 && rect.bottom >= vh;
      el.style.setProperty('--p', progress.toFixed(4));
      setState({ progress, active });
    };

    const onScroll = () => {
      if (pending.current) return;
      pending.current = true;
      raf.current = requestAnimationFrame(compute);
    };

    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref]);

  return state;
}
