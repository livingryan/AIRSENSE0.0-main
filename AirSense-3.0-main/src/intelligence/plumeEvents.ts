import type { FluxPoint } from './methaneFlux';

export interface PlumeEvent {
  id: string;
  startedAt: number;
  endedAt: number;
  durationHours: number;
  peakPpb: number;
  peakAnomaly: number;
  peakAt: number;
  riseRatePpbHr: number;
  decayRatePpbHr: number;
  integratedPpbHours: number;
  severity: 'minor' | 'notable' | 'major' | 'critical';
  shape: 'sharp-release' | 'slow-build' | 'plateau' | 'ragged';
}

function severityFor(peakAnomaly: number, integrated: number): PlumeEvent['severity'] {
  if (peakAnomaly > 900 || integrated > 4000) return 'critical';
  if (peakAnomaly > 450 || integrated > 1800) return 'major';
  if (peakAnomaly > 180) return 'notable';
  return 'minor';
}

/**
 * Detect plume events as excursions above a dynamic threshold:
 * threshold = max(60 ppb, mean + 1.5 x robust spread).
 * Events shorter than minPoints are discarded.
 */
export function detectPlumeEvents(points: FluxPoint[], minPoints = 3): PlumeEvent[] {
  if (points.length < minPoints * 2) return [];

  const anomalies = points.map((p) => p.anomaly);
  const mean = anomalies.reduce((a, b) => a + b, 0) / anomalies.length;
  const spread = Math.sqrt(
    anomalies.reduce((a, b) => a + (b - mean) ** 2, 0) / anomalies.length,
  );
  const threshold = Math.max(60, mean + 1.5 * spread);

  const events: PlumeEvent[] = [];
  let run: FluxPoint[] = [];

  const flush = () => {
    if (run.length >= minPoints) {
      const peak = run.reduce((a, b) => (b.anomaly > a.anomaly ? b : a), run[0]);
      const startedAt = run[0].timestamp;
      const endedAt = run[run.length - 1].timestamp;
      const durationHours = Math.max(0.25, (endedAt - startedAt) / 3_600_000);

      const riseHours = Math.max(0.25, (peak.timestamp - startedAt) / 3_600_000);
      const decayHours = Math.max(0.25, (endedAt - peak.timestamp) / 3_600_000);

      let integrated = 0;
      for (let i = 1; i < run.length; i += 1) {
        const dt = (run[i].timestamp - run[i - 1].timestamp) / 3_600_000;
        integrated += ((run[i].anomaly + run[i - 1].anomaly) / 2) * dt;
      }

      const riseRate = (peak.anomaly - run[0].anomaly) / riseHours;
      const decayRate = (peak.anomaly - run[run.length - 1].anomaly) / decayHours;
      const peakRatio = peak.anomaly > 0 ? integrated / (peak.anomaly * durationHours) : 0;

      const shape: PlumeEvent['shape'] =
        riseRate > decayRate * 2.2
          ? 'sharp-release'
          : decayRate > riseRate * 2.2
            ? 'slow-build'
            : peakRatio > 0.72
              ? 'plateau'
              : 'ragged';

      events.push({
        id: `plume-${startedAt}`,
        startedAt,
        endedAt,
        durationHours: +durationHours.toFixed(2),
        peakPpb: +peak.ppb.toFixed(1),
        peakAnomaly: +peak.anomaly.toFixed(1),
        peakAt: peak.timestamp,
        riseRatePpbHr: +riseRate.toFixed(1),
        decayRatePpbHr: +decayRate.toFixed(1),
        integratedPpbHours: +integrated.toFixed(0),
        severity: severityFor(peak.anomaly, integrated),
        shape,
      });
    }
    run = [];
  };

  for (const p of points) {
    if (p.anomaly >= threshold) run.push(p);
    else flush();
  }
  flush();

  return events.sort((a, b) => b.peakAnomaly - a.peakAnomaly);
}
