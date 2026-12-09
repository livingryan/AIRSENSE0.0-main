import { useMemo } from 'react';
import { HoloPanel } from './HoloPanel';

export interface RoseSample {
  windDir: number; // degrees
  value: number; // AQI or methane anomaly
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function sectorOf(deg: number): number {
  return Math.round(((deg % 360) + 360) % 360 / 45) % 8;
}

export function PollutionRose({
  samples,
  metric = 'AQI',
  size = 220,
}: {
  samples: RoseSample[];
  metric?: string;
  size?: number;
}) {
  const sectors = useMemo(() => {
    const sums = new Array<number>(8).fill(0);
    const counts = new Array<number>(8).fill(0);
    for (const s of samples) {
      if (!Number.isFinite(s.windDir) || !Number.isFinite(s.value)) continue;
      const i = sectorOf(s.windDir);
      sums[i] += s.value;
      counts[i] += 1;
    }
    return sums.map((sum, i) => ({
      dir: DIRS[i],
      mean: counts[i] ? sum / counts[i] : 0,
      count: counts[i],
    }));
  }, [samples]);

  const max = Math.max(...sectors.map((s) => s.mean), 1);
  const cx = size / 2;
  const cy = size / 2;
  const rMax = size * 0.4;
  const rInner = size * 0.12;

  if (!samples.length) {
    return (
      <HoloPanel label="Pollution rose" status="idle">
        <p className="rose-empty">Needs paired wind-direction and {metric} readings.</p>
      </HoloPanel>
    );
  }

  const worst = sectors.reduce((a, b) => (b.mean > a.mean ? b : a), sectors[0]);

  return (
    <HoloPanel label="Pollution rose" title={`${metric} by wind sector`} status="live">
      <div className="rose-wrap">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          width={size}
          height={size}
          role="img"
          aria-label={`${metric} distribution across wind sectors, worst from ${worst.dir}`}
        >
          {[0.33, 0.66, 1].map((f) => (
            <circle
              key={f}
              cx={cx}
              cy={cy}
              r={rInner + f * (rMax - rInner)}
              className="rose-grid"
            />
          ))}

          {sectors.map((s, i) => {
            const a0 = (i / 8) * Math.PI * 2 - Math.PI / 2 - 0.34;
            const a1 = (i / 8) * Math.PI * 2 - Math.PI / 2 + 0.34;
            const r = rInner + (s.mean / max) * (rMax - rInner);
            const x0 = cx + Math.cos(a0) * rInner;
            const y0 = cy + Math.sin(a0) * rInner;
            const x1 = cx + Math.cos(a0) * r;
            const y1 = cy + Math.sin(a0) * r;
            const x2 = cx + Math.cos(a1) * r;
            const y2 = cy + Math.sin(a1) * r;
            const x3 = cx + Math.cos(a1) * rInner;
            const y3 = cy + Math.sin(a1) * rInner;
            return (
              <path
                key={s.dir}
                className={`rose-wedge ${s.dir === worst.dir ? 'is-worst' : ''}`}
                style={{ opacity: 0.35 + (s.mean / max) * 0.65 }}
                d={`M${x0} ${y0} L${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2} L${x3} ${y3} A${rInner} ${rInner} 0 0 0 ${x0} ${y0} Z`}
              >
                <title>{`${s.dir}: mean ${Math.round(s.mean)} ${metric} (${s.count} obs)`}</title>
              </path>
            );
          })}

          {DIRS.map((d, i) => {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
            return (
              <text
                key={d}
                className="rose-tick"
                x={cx + Math.cos(a) * (rMax + 12)}
                y={cy + Math.sin(a) * (rMax + 12)}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {d}
              </text>
            );
          })}
        </svg>
        <p className="rose-note">
          Dirtiest air arrives on <strong>{worst.dir}</strong> flow (mean {Math.round(worst.mean)}{' '}
          {metric}). Upwind sources in that sector dominate exposure.
        </p>
      </div>
    </HoloPanel>
  );
}
