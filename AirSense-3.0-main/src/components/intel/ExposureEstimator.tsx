import { useMemo, useState } from 'react';
import { HoloPanel } from './HoloPanel';

/** AQI (CPCB) -> approximate PM2.5 ug/m3 midpoint for the band. */
function aqiToPm25(aqi: number): number {
  const pts: [number, number][] = [
    [0, 0],
    [50, 30],
    [100, 60],
    [200, 90],
    [300, 120],
    [400, 250],
    [500, 380],
  ];
  for (let i = 1; i < pts.length; i += 1) {
    if (aqi <= pts[i][0]) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((aqi - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 380;
}

export function ExposureEstimator({ aqi }: { aqi: number }) {
  const [hours, setHours] = useState(2);
  const pm25 = useMemo(() => aqiToPm25(aqi), [aqi]);

  // 24h-equivalent exposure weighted by outdoor hours (indoors ~ 0.5x outdoor).
  const indoorFactor = 0.5;
  const effective = (pm25 * hours + pm25 * indoorFactor * (24 - hours)) / 24;
  const cigs = effective / 22; // Berkeley Earth equivalence

  return (
    <HoloPanel label="Exposure estimate" title="What today costs your lungs" status="live">
      <div className="exp-readout">
        <div>
          <span className="exp-big font-mono">{cigs.toFixed(1)}</span>
          <span className="exp-unit">cigarette-equivalents / day</span>
        </div>
        <div className="exp-side font-mono">
          <span>{Math.round(pm25)} µg/m³ PM2.5</span>
          <span>{Math.round(effective)} µg/m³ effective</span>
        </div>
      </div>

      <label className="exp-control">
        <span className="t-label">Hours outdoors: {hours}h</span>
        <input
          type="range"
          min={0}
          max={16}
          step={1}
          value={hours}
          onChange={(e) => setHours(Number(e.target.value))}
          aria-label="Hours spent outdoors"
        />
      </label>

      <p className="exp-note">
        Order-of-magnitude estimate from the CPCB-to-PM2.5 midpoint and the Berkeley Earth
        equivalence (~22 µg/m³ PM2.5 ≈ one cigarette). Indoor exposure assumed at half of outdoor.
        Not a medical measurement.
      </p>
    </HoloPanel>
  );
}
