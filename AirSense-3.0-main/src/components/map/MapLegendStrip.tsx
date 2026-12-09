interface LegendItem {
  label: string;
  tone: string;
  note?: string;
}

export function MapLegendStrip({ items }: { items: LegendItem[] }) {
  return (
    <div className="mlegend" aria-label="Map legend">
      {items.map((i) => (
        <span className="mlegend-item" key={i.label}>
          <span className="mlegend-dot" style={{ background: i.tone }} aria-hidden="true" />
          {i.label}
          {i.note && <small>{i.note}</small>}
        </span>
      ))}
    </div>
  );
}
