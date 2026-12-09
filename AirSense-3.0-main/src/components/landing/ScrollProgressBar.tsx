import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/**
 * Hairline scroll-progress indicator fixed at the top of the landing viewport.
 * Uses CSS `animation-timeline: scroll()` where supported, with a lightweight
 * rAF scroll listener fallback for browsers without Scroll-driven Animations.
 */
export function ScrollProgressBar() {
  const reduced = usePrefersReducedMotion();
  const [progress, setProgress] = useState(0);
  const [supportsScrollTimeline, setSupportsScrollTimeline] = useState(false);

  useEffect(() => {
    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
      setSupportsScrollTimeline(CSS.supports('animation-timeline: scroll()'));
    }
  }, []);

  useEffect(() => {
    if (reduced || supportsScrollTimeline) return;

    let rafId = 0;
    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.max(0, Math.min(1, window.scrollY / max)));
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reduced, supportsScrollTimeline]);

  if (reduced) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 inset-x-0 h-[2px] bg-transparent"
      style={{ zIndex: 'var(--z-toast)' }}
    >
      <div
        className="h-full origin-left bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.55)]"
        style={
          supportsScrollTimeline
            ? {
                animation: 'airsense-scroll-progress linear both',
                animationTimeline: 'scroll(root block)',
              }
            : {
                transform: `scaleX(${progress})`,
                transition: 'transform 80ms linear',
              }
        }
      />
      {supportsScrollTimeline && (
        <style>{`
          @keyframes airsense-scroll-progress {
            from { transform: scaleX(0); }
            to { transform: scaleX(1); }
          }
        `}</style>
      )}
    </div>
  );
}
