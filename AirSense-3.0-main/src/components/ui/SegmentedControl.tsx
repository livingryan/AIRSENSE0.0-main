import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  dotColor?: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Single-select pill group with a GPU-composited sliding active indicator pill.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: SegmentedControlProps<T>) {
  const prefersReduced = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const activeEl = tabRefs.current[value];
    if (!activeEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [measure, options]);

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] w-fit max-w-full overflow-x-auto scrollbar-none ${className}`}
      role="tablist"
      aria-label={ariaLabel}
    >
      {indicator.ready && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-[5px] bg-[var(--color-surface-2)] border border-[var(--color-border-strong)]/60 ${
            prefersReduced
              ? ''
              : 'transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]'
          }`}
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
          }}
        />
      )}

      {options.map((opt) => {
        const isActive = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              tabRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(opt.value)}
            className={`relative z-[1] flex items-center gap-1.5 rounded-lg capitalize transition-colors ${
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]'
            } ${
              isActive
                ? 'font-semibold text-[var(--color-text)]'
                : 'text-muted hover:text-[var(--color-text)]'
            }`}
          >
            {opt.dotColor && (
              <span className="status-dot !w-[6px] !h-[6px]" style={{ backgroundColor: opt.dotColor }} aria-hidden="true" />
            )}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span className={`mono-label tnum ${isActive ? 'text-secondary' : 'text-muted'}`}>
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
