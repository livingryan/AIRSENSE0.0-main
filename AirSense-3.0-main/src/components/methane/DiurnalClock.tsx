import type { DiurnalBin } from '@/intelligence';

interface Props {
  bins: DiurnalBin[];
  signature: string;
  size?: number;
}

export function DiurnalClock({ bins, signature, size = 180 }: Props) {
  const max = Math.max(...bins.map((b) => b.meanAnomaly), 1);
  const cx = size / 2;
  const cy = size / 2;
  const rInner = size * 0.21;
  const rOuter = size * 0.45;

  return (
    <div className="diurnal" style={{ width: size }}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        role="img"
        aria-label={`24-hour methane anomaly signature, ${signature}`}
      >
        <circle cx={cx} cy={cy} r={rOuter} className="diurnal-ring" />
        <circle cx={cx} cy={cy} r={rInner} className="diurnal-ring" />

        {bins.map((b) => {
          const a0 = (b.hour / 24) * Math.PI * 2 - Math.PI / 2;
          const a1 = ((b.hour + 1) / 24) * Math.PI * 2 - Math.PI / 2;
          const mag = rInner + (b.meanAnomaly / max) * (rOuter - rInner);
          const x0 = cx + Math.cos(a0) * rInner;
          const y0 = cy + Math.sin(a0) * rInner;
          const x1 = cx + Math.cos(a0) * mag;
          const y1 = cy + Math.sin(a0) * mag;
          const x2 = cx + Math.cos(a1) * mag;
          const y2 = cy + Math.sin(a1) * mag;
          const x3 = cx + Math.cos(a1) * rInner;
          const y3 = cy + Math.sin(a1) * rInner;
          const night = b.hour >= 21 || b.hour <= 6;

          return (
            <path
              key={b.hour}
              className={`diurnal-wedge ${night ? 'is-night' : ''}`}
              style={{ opacity: 0.25 + (b.meanAnomaly / max) * 0.75 }}
              d={`M${x0} ${y0} L${x1} ${y1} A${mag} ${mag} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${rInner} ${rInner} 0 0 0 ${x0} ${y0} Z`}
            >
              <title>{`${String(b.hour).padStart(2, '0')}:00 - ${b.meanAnomaly} ppb anomaly`}</title>
            </path>
          );
        })}

        {[0, 6, 12, 18].map((h) => {
          const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
          return (
            <text
              key={h}
              className="diurnal-tick"
              x={cx + Math.cos(a) * (rOuter + 11)}
              y={cy + Math.sin(a) * (rOuter + 11)}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {String(h).padStart(2, '0')}
            </text>
          );
        })}
      </svg>
      <span className="diurnal-label t-label">{signature} signature</span>
    </div>
  );
}
