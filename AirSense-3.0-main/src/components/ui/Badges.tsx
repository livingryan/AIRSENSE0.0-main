const SEVERITY_STYLE: Record<string, string> = {
  low: 'text-[var(--color-text-secondary)] border-[var(--color-border)] bg-transparent',
  medium: 'text-[var(--color-moderate-text)] border-[var(--color-moderate)]/35 bg-transparent',
  high: 'text-[var(--color-warning-text)] border-[var(--color-warning)]/40 bg-transparent',
  critical: 'text-[var(--color-critical-text)] border-[var(--color-critical)]/45 bg-[var(--color-primary-soft)]',
};

/** Minimal outline severity tag. */
export function SeverityBadge({ severity }: { severity: string }) {
  const cls = SEVERITY_STYLE[severity] ?? 'text-[var(--color-text-secondary)] border-[var(--color-border)]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[11px] font-medium capitalize ${cls}`}>
      {severity}
    </span>
  );
}

/** Minimal risk level tag. */
export function RiskBadge({ level }: { level: string }) {
  const cls = SEVERITY_STYLE[level] ?? 'text-[var(--color-text-secondary)] border-[var(--color-border)]';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[11px] font-medium capitalize ${cls}`}>
      {level}
    </span>
  );
}
