import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

interface NumberTickerProps {
  value: number | string | null | undefined;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  fallback?: string;
  className?: string;
}

function parseNumericValue(val: number | string | null | undefined): number | null {
  if (val === null || val === undefined || typeof val === 'boolean') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function inferDecimals(val: number | string | null | undefined): number {
  if (typeof val === 'string') {
    const dot = val.trim().indexOf('.');
    return dot === -1 ? 0 : Math.min(val.trim().length - dot - 1, 4);
  }
  if (typeof val === 'number' && !Number.isInteger(val)) {
    const parts = String(val).split('.');
    return parts[1] ? Math.min(parts[1].length, 4) : 0;
  }
  return 0;
}

/**
 * Tabular numeric roll-up:
 * - Animates smoothly on first in-view intersection.
 * - Tweens only deltas on live updates.
 * - Announces final value cleanly via aria-label while animated digits are aria-hidden.
 * - Renders null/NaN/non-numeric strings statically without flashing.
 */
export function NumberTicker({
  value,
  decimals,
  prefix = '',
  suffix = '',
  durationMs = 650,
  fallback = '—',
  className = '',
}: NumberTickerProps) {
  const prefersReduced = usePrefersReducedMotion();
  const numericTarget = parseNumericValue(value);
  const precision = decimals ?? inferDecimals(value);

  const formattedTarget =
    numericTarget !== null
      ? `${prefix}${numericTarget.toFixed(precision)}${suffix}`
      : typeof value === 'string' && value.trim().length > 0
        ? `${prefix}${value}${suffix}`
        : fallback;

  const spanRef = useRef<HTMLSpanElement>(null);
  const hasEnteredRef = useRef(false);
  const currentRef = useRef<number>(numericTarget ?? 0);
  const [inView, setInView] = useState(prefersReduced);
  const [displayNum, setDisplayNum] = useState<number>(numericTarget ?? 0);

  useEffect(() => {
    const el = spanRef.current;
    if (!el || prefersReduced || hasEnteredRef.current) return;
    if (typeof IntersectionObserver === 'undefined') {
      hasEnteredRef.current = true;
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          hasEnteredRef.current = true;
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [prefersReduced]);

  useEffect(() => {
    if (numericTarget === null) return;
    if (prefersReduced || !inView) {
      currentRef.current = numericTarget;
      setDisplayNum(numericTarget);
      return;
    }

    const startVal = hasEnteredRef.current && currentRef.current === numericTarget
      ? 0
      : currentRef.current;

    if (Math.abs(startVal - numericTarget) < 1e-6) {
      setDisplayNum(numericTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / durationMs, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (numericTarget - startVal) * eased;
      currentRef.current = next;
      setDisplayNum(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = numericTarget;
        setDisplayNum(numericTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericTarget, inView, prefersReduced, durationMs]);

  if (numericTarget === null) {
    return (
      <span ref={spanRef} className={`tnum ${className}`}>
        {formattedTarget}
      </span>
    );
  }

  const visibleNumber =
    prefersReduced || !inView ? numericTarget.toFixed(precision) : displayNum.toFixed(precision);

  return (
    <span ref={spanRef} aria-label={formattedTarget} className={`tnum ${className}`}>
      <span aria-hidden="true">
        {prefix}
        {visibleNumber}
        {suffix}
      </span>
    </span>
  );
}
