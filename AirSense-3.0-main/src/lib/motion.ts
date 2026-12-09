/** Minimal tween engine — anime.js ergonomics, zero dependencies. */

export type Easing = (t: number) => number;

export const easings: Record<string, Easing> = {
  linear: (t) => t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  outExpo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  outElastic: (t) => {
    if (t === 0 || t === 1) return t;
    const p = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * p) + 1;
  },
};

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export interface TweenOptions {
  from: number;
  to: number;
  duration?: number;
  delay?: number;
  easing?: Easing | keyof typeof easings;
  onUpdate: (value: number, progress: number) => void;
  onComplete?: () => void;
}

/** Runs a tween. Returns a cancel function. */
export function tween(opts: TweenOptions): () => void {
  const {
    from, to,
    duration = 800,
    delay = 0,
    easing = 'outCubic',
    onUpdate,
    onComplete,
  } = opts;

  const ease: Easing = typeof easing === 'function' ? easing : easings[easing] ?? easings.outCubic;

  if (prefersReducedMotion() || duration <= 0) {
    onUpdate(to, 1);
    onComplete?.();
    return () => {};
  }

  let raf = 0;
  let start = 0;
  let cancelled = false;

  const step = (now: number) => {
    if (cancelled) return;
    if (!start) start = now;
    const elapsed = now - start - delay;
    if (elapsed < 0) { raf = requestAnimationFrame(step); return; }
    const p = Math.min(elapsed / duration, 1);
    onUpdate(from + (to - from) * ease(p), p);
    if (p < 1) raf = requestAnimationFrame(step);
    else onComplete?.();
  };

  raf = requestAnimationFrame(step);
  return () => { cancelled = true; cancelAnimationFrame(raf); };
}

/** Frame-rate independent interpolation for pointer-following effects. */
export function damp(current: number, target: number, lambda = 0.14): number {
  return current + (target - current) * lambda;
}

export type StaggerOrigin = 'first' | 'last' | 'center';

/** stagger(60) -> (index) => delay in ms */
export function stagger(
  step: number,
  options: { start?: number; from?: StaggerOrigin; total?: number } = {}
): (index: number) => number {
  const { start = 0, from = 'first', total = 0 } = options;
  return (index: number) => {
    if (from === 'last' && total) return start + (total - 1 - index) * step;
    if (from === 'center' && total) return start + Math.abs(index - (total - 1) / 2) * step;
    return start + index * step;
  };
}

/** Clamp helper used by canvas effects. */
export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/** Cheap deterministic pseudo-noise for flow fields (no simplex dependency). */
export function flowNoise(x: number, y: number, t: number): number {
  return (
    Math.sin(x * 0.0042 + t * 0.00022) * 1.6 +
    Math.cos(y * 0.0051 - t * 0.00031) * 1.3 +
    Math.sin((x + y) * 0.0026 + t * 0.00017) * 0.9
  );
}
