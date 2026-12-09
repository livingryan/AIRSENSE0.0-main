interface Props<T extends string> {
  items: { id: T; label: string; badge?: number }[];
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

export function SegmentedScroller<T extends string>({
  items,
  active,
  onChange,
  ariaLabel,
}: Props<T>) {
  return (
    <div className="segscroll" role="tablist" aria-label={ariaLabel}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          aria-selected={active === it.id}
          className={`segscroll-btn ${active === it.id ? 'is-on' : ''}`}
          onClick={() => onChange(it.id)}
        >
          {it.label}
          {typeof it.badge === 'number' && it.badge > 0 && <small>{it.badge}</small>}
        </button>
      ))}
    </div>
  );
}
