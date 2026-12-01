/**
 * Understated typographic disclosure shown only when simulated / reference data is active.
 */
export function DemoBadge({ show, label }: { show?: boolean; label?: string }) {
  if (!show) return null;
  return (
    <span className="text-[11px] font-mono uppercase tracking-[0.06em] text-muted">
      {label ?? 'Reference'}
    </span>
  );
}
