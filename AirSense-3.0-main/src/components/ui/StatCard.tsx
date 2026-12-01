import type { ReactNode } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { NumberTicker } from '@/components/ui/NumberTicker';

export type MetricTone = 'neutral' | 'green' | 'yellow' | 'orange' | 'red' | 'blue';

interface StatCardProps {
  label: string;
  value: string | number | null | undefined;
  unit?: string;
  decimals?: number;
  prefix?: string;
  trend?: 'up' | 'down' | 'stable';
  trendLabel?: string;
  tone?: MetricTone;
  subtitle?: string;
  footer?: ReactNode;
  icon?: ReactNode;
  className?: string;
  animateValue?: boolean;
}

const toneStyles: Record<
  MetricTone,
  {
    valueColor: string;
    dotBg: string;
    iconColor: string;
  }
> = {
  neutral: {
    valueColor: 'text-[var(--color-text)]',
    dotBg: 'bg-[var(--color-text-muted)]',
    iconColor: 'text-[var(--color-text-secondary)]',
  },
  green: {
    valueColor: 'text-[var(--color-good-text)]',
    dotBg: 'bg-[var(--color-good)]',
    iconColor: 'text-[var(--color-good-text)]',
  },
  yellow: {
    valueColor: 'text-[var(--color-moderate-text)]',
    dotBg: 'bg-[var(--color-moderate)]',
    iconColor: 'text-[var(--color-moderate-text)]',
  },
  orange: {
    valueColor: 'text-[var(--color-warning-text)]',
    dotBg: 'bg-[var(--color-warning)]',
    iconColor: 'text-[var(--color-warning-text)]',
  },
  red: {
    valueColor: 'text-[var(--color-critical-text)]',
    dotBg: 'bg-[var(--color-critical)]',
    iconColor: 'text-[var(--color-critical-text)]',
  },
  blue: {
    valueColor: 'text-[var(--color-primary-text)]',
    dotBg: 'bg-[var(--color-primary-bg)]',
    iconColor: 'text-[var(--color-primary-text)]',
  },
};

/**
 * Minimal telemetry KPI card with AA-verified semantic tokens and tabular numeric roll-up.
 */
export function StatCard({
  label,
  value,
  unit,
  decimals,
  prefix = '',
  trend,
  trendLabel,
  tone = 'neutral',
  subtitle,
  footer,
  icon,
  className = '',
  animateValue = true,
}: StatCardProps) {
  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;

  const trendPillClass =
    trend === 'up'
      ? 'text-[var(--color-critical-text)] bg-rose-500/10 border border-rose-500/25'
      : trend === 'down'
        ? 'text-[var(--color-good-text)] bg-emerald-500/10 border border-emerald-500/25'
        : 'text-[var(--color-text-secondary)] bg-[var(--color-surface-2)] border border-[var(--color-border)]';

  const style = toneStyles[tone];

  return (
    <SpotlightCard
      className={`group flex flex-col p-4 rounded-lg hover:border-[var(--color-border-strong)] ${className}`}
    >
      {/* Header: Label + subtle semantic marker, Trend pill */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon ? (
            <span className={`${style.iconColor} flex-shrink-0`}>{icon}</span>
          ) : (
            <span className={`w-2 h-2 rounded-full ${style.dotBg} flex-shrink-0`} aria-hidden="true" />
          )}
          <span className="kicker !text-[10.5px] font-semibold tracking-wider text-muted group-hover:text-[var(--color-text)] transition-colors truncate">
            {label}
          </span>
        </div>

        {trend && (
          <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-medium px-2 py-0.5 rounded-[4px] flex-shrink-0 ${trendPillClass}`}>
            <TrendIcon className="w-3 h-3" aria-hidden="true" />
            {trendLabel}
          </span>
        )}
      </div>

      {/* Value */}
      <div className="flex items-baseline gap-1.5 my-0.5">
        <span className={`metric-value text-2xl sm:text-[26px] font-semibold tracking-tight leading-none ${style.valueColor}`}>
          {animateValue ? (
            <NumberTicker value={value} decimals={decimals} prefix={prefix} />
          ) : (
            <>
              {prefix}
              {value ?? '—'}
            </>
          )}
        </span>
        {unit && value !== null && value !== undefined && value !== '—' && (
          <span className="text-xs text-muted font-mono font-medium ml-0.5">{unit}</span>
        )}
      </div>

      {/* Context Subtitle */}
      {subtitle && (
        <p className="text-[12px] text-muted mt-2 flex items-center gap-1">
          {subtitle}
        </p>
      )}

      {/* Optional Footer */}
      {footer && (
        <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-[11px] text-muted font-mono">
          {footer}
        </div>
      )}
    </SpotlightCard>
  );
}
