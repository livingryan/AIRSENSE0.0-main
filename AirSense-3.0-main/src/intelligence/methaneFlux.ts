import type { MetReading } from './types';

export interface MethaneSample {
  ppb: number;
  timestamp: number;
  lat?: number;
  lon?: number;
}

export type FluxRegime =
  | 'background'
  | 'diffuse-elevated'
  | 'episodic-plume'
  | 'sustained-source'
  | 'extreme-release';

export interface FluxPoint {
  timestamp: number;
  ppb: number;
  background: number;
  anomaly: number;
  smoothed: number;
  fluxKgHr: number | null;
  confidence: number;
}

export interface DiurnalBin {
  hour: number;
  meanAnomaly: number;
  samples: number;
  share: number;
}

export interface MethaneFluxAnalysis {
  points: FluxPoint[];
  regime: FluxRegime;
  regimeLabel: string;
  backgroundPpb: number;
  peakAnomaly: number;
  peakAt: number;
  meanAnomaly: number;
  trendPpbPerDay: number;
  volatility: number;
  estimatedFluxKgHr: number | null;
  diurnal: DiurnalBin[];
  diurnalSignature: 'nocturnal' | 'daytime' | 'flat' | 'bimodal';
  interpretation: string;
  dataQuality: number;
}

const GLOBAL_BACKGROUND_PPB = 1900;
const HOUR = 3_600_000;

/** Rolling percentile as a robust background estimate, immune to plume spikes. */
function rollingPercentile(values: number[], window: number, p: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const start = Math.max(0, i - window + 1);
    const slice = values.slice(start, i + 1).slice().sort((a, b) => a - b);
    const idx = Math.min(slice.length - 1, Math.floor(slice.length * p));
    out.push(slice[idx]);
  }
  return out;
}

/** Savitzky-Golay style smoothing without the library: weighted 5-point quadratic. */
function smooth(values: number[]): number[] {
  if (values.length < 5) return values.slice();
  const w = [-3, 12, 17, 12, -3];
  const norm = 35;
  const out = values.slice();
  for (let i = 2; i < values.length - 2; i += 1) {
    let acc = 0;
    for (let k = -2; k <= 2; k += 1) acc += values[i + k] * w[k + 2];
    out[i] = acc / norm;
  }
  return out;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = values.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function linearSlopePerDay(points: { t: number; v: number }[]): number {
  if (points.length < 2) return 0;
  const t0 = points[0].t;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of points) {
    const x = (p.t - t0) / 86_400_000;
    sx += x;
    sy += p.v;
    sxx += x * x;
    sxy += x * p.v;
  }
  const n = points.length;
  const denom = n * sxx - sx * sx;
  return denom === 0 ? 0 : (n * sxy - sx * sy) / denom;
}

/**
 * Mass-flux estimate using a simplified Gaussian cross-sectional method.
 * flux (kg/hr) ~= anomaly(ppb) -> mg/m3 x wind(m/s) x effective plume area(m2) x 3.6
 * Effective area is a conservative fixed cross-section; this is an order-of-magnitude
 * indicator, labelled as such in the UI, not a regulatory measurement.
 */
function estimateFlux(anomalyPpb: number, windSpeedKmh: number): number | null {
  if (anomalyPpb <= 25 || windSpeedKmh <= 0.5) return null;
  const ppbToMgM3 = 0.000656; // CH4 at ~20C, 1 atm
  const mgPerM3 = anomalyPpb * ppbToMgM3;
  const windMs = windSpeedKmh / 3.6;
  const crossSectionM2 = 50_000; // 500m wide x 100m deep nominal plume slice
  const mgPerSec = mgPerM3 * windMs * crossSectionM2;
  return +((mgPerSec * 3600) / 1_000_000).toFixed(2); // -> kg/hr
}

function regimeFor(meanAnomaly: number, peakAnomaly: number, volatility: number): FluxRegime {
  if (peakAnomaly > 900) return 'extreme-release';
  if (meanAnomaly > 250 && volatility < 0.45) return 'sustained-source';
  if (peakAnomaly > 350 && volatility >= 0.45) return 'episodic-plume';
  if (meanAnomaly > 80) return 'diffuse-elevated';
  return 'background';
}

const REGIME_LABEL: Record<FluxRegime, string> = {
  background: 'Background',
  'diffuse-elevated': 'Diffuse elevation',
  'episodic-plume': 'Episodic plume',
  'sustained-source': 'Sustained source',
  'extreme-release': 'Extreme release',
};

export function analyseMethaneFlux(
  samples: MethaneSample[],
  met: MetReading[] = [],
): MethaneFluxAnalysis | null {
  if (samples.length < 6) return null;

  const sorted = samples.slice().sort((a, b) => a.timestamp - b.timestamp);
  const values = sorted.map((s) => s.ppb);

  const window = Math.max(6, Math.min(48, Math.floor(sorted.length / 4)));
  const background = rollingPercentile(values, window, 0.15);
  const smoothed = smooth(values);

  const metByTime = met.slice().sort((a, b) => a.timestamp - b.timestamp);
  const windAt = (ts: number): number => {
    if (!metByTime.length) return 0;
    let best = metByTime[0];
    let bestGap = Math.abs(best.timestamp - ts);
    for (const m of metByTime) {
      const gap = Math.abs(m.timestamp - ts);
      if (gap < bestGap) {
        best = m;
        bestGap = gap;
      }
    }
    return bestGap <= 6 * HOUR ? best.windSpeed : 0;
  };

  const points: FluxPoint[] = sorted.map((s, i) => {
    const bg = Math.max(GLOBAL_BACKGROUND_PPB * 0.95, background[i]);
    const anomaly = Math.max(0, s.ppb - bg);
    const wind = windAt(s.timestamp);
    return {
      timestamp: s.timestamp,
      ppb: s.ppb,
      background: +bg.toFixed(1),
      anomaly: +anomaly.toFixed(1),
      smoothed: +smoothed[i].toFixed(1),
      fluxKgHr: estimateFlux(anomaly, wind),
      confidence: wind > 0.5 ? 0.78 : 0.42,
    };
  });

  const anomalies = points.map((p) => p.anomaly);
  const meanAnomaly = anomalies.reduce((a, b) => a + b, 0) / anomalies.length;
  const peak = points.reduce((a, b) => (b.anomaly > a.anomaly ? b : a), points[0]);
  const med = median(anomalies);
  const mad = median(anomalies.map((a) => Math.abs(a - med)));
  const volatility = med > 0 ? +Math.min(1.5, mad / med).toFixed(2) : 0;

  const trendPpbPerDay = +linearSlopePerDay(
    points.map((p) => ({ t: p.timestamp, v: p.ppb })),
  ).toFixed(2);

  const bins: DiurnalBin[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    meanAnomaly: 0,
    samples: 0,
    share: 0,
  }));

  for (const p of points) {
    const h = new Date(p.timestamp).getHours();
    bins[h].meanAnomaly += p.anomaly;
    bins[h].samples += 1;
  }

  let diurnalTotal = 0;
  for (const b of bins) {
    b.meanAnomaly = b.samples ? +(b.meanAnomaly / b.samples).toFixed(1) : 0;
    diurnalTotal += b.meanAnomaly;
  }
  for (const b of bins) {
    b.share = diurnalTotal > 0 ? +(b.meanAnomaly / diurnalTotal).toFixed(4) : 0;
  }

  const night = bins.filter((b) => b.hour >= 21 || b.hour <= 6).reduce((a, b) => a + b.meanAnomaly, 0);
  const day = bins.filter((b) => b.hour > 9 && b.hour < 17).reduce((a, b) => a + b.meanAnomaly, 0);
  const morningPeak = Math.max(...bins.slice(6, 11).map((b) => b.meanAnomaly));
  const eveningPeak = Math.max(...bins.slice(17, 22).map((b) => b.meanAnomaly));
  const flatness = Math.abs(night - day) / Math.max(1, night + day);

  const diurnalSignature: MethaneFluxAnalysis['diurnalSignature'] =
    morningPeak > meanAnomaly * 1.6 && eveningPeak > meanAnomaly * 1.6
      ? 'bimodal'
      : flatness < 0.18
        ? 'flat'
        : night > day
          ? 'nocturnal'
          : 'daytime';

  const fluxValues = points.map((p) => p.fluxKgHr).filter((f): f is number => f !== null);
  const estimatedFluxKgHr = fluxValues.length
    ? +(fluxValues.reduce((a, b) => a + b, 0) / fluxValues.length).toFixed(2)
    : null;

  const regime = regimeFor(meanAnomaly, peak.anomaly, volatility);

  const spanHours = (sorted[sorted.length - 1].timestamp - sorted[0].timestamp) / HOUR;
  const expected = Math.max(1, spanHours);
  const dataQuality = +Math.min(1, (sorted.length / expected) * (metByTime.length ? 1 : 0.7)).toFixed(2);

  const signatureNote =
    diurnalSignature === 'nocturnal'
      ? 'Night-weighted anomalies point to a steady emitter trapped under a shallow nocturnal boundary layer.'
      : diurnalSignature === 'daytime'
        ? 'Daytime-weighted anomalies suggest an activity-driven source such as process, traffic-adjacent or managed venting.'
        : diurnalSignature === 'bimodal'
          ? 'Twin morning and evening peaks indicate activity cycles rather than a continuous leak.'
          : 'Flat diurnal profile is consistent with a continuous emitter or well-mixed regional background.';

  const interpretation = `${REGIME_LABEL[regime]} regime. Mean anomaly ${meanAnomaly.toFixed(0)} ppb above a ${points[0].background.toFixed(0)} ppb local background, peaking ${peak.anomaly.toFixed(0)} ppb. ${signatureNote}`;

  return {
    points,
    regime,
    regimeLabel: REGIME_LABEL[regime],
    backgroundPpb: +median(points.map((p) => p.background)).toFixed(1),
    peakAnomaly: +peak.anomaly.toFixed(1),
    peakAt: peak.timestamp,
    meanAnomaly: +meanAnomaly.toFixed(1),
    trendPpbPerDay,
    volatility,
    estimatedFluxKgHr,
    diurnal: bins,
    diurnalSignature,
    interpretation,
    dataQuality,
  };
}
