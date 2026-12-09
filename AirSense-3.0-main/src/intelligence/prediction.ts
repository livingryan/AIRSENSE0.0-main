import type { AirReading, ForecastDay, MetReading, RiskForecast } from './types';

const DAY = 86_400_000;

function bandLabel(aqi: number): string {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Satisfactory';
  if (aqi <= 200) return 'Moderate';
  if (aqi <= 300) return 'Poor';
  if (aqi <= 400) return 'Very Poor';
  return 'Severe';
}

function ewma(values: number[], alpha = 0.35): number {
  if (!values.length) return 0;
  let mean = values[0];
  for (let i = 1; i < values.length; i += 1) {
    mean = alpha * values[i] + (1 - alpha) * mean;
  }
  return mean;
}

function slopePerDay(readings: AirReading[]): number {
  if (readings.length < 2) return 0;
  const n = readings.length;
  const t0 = readings[0].timestamp;
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;

  for (const r of readings) {
    const x = (r.timestamp - t0) / DAY;
    sx += x;
    sy += r.aqi;
    sxx += x * x;
    sxy += x * r.aqi;
  }

  const denom = n * sxx - sx * sx;
  return denom === 0 ? 0 : (n * sxy - sx * sy) / denom;
}

function ventilation(met: MetReading): number {
  const mixingHeight = met.mixingHeight ?? (met.temperature > 24 ? 1400 : 650);
  const raw = (met.windSpeed * mixingHeight) / (12 * 900);
  return Math.max(0.25, Math.min(2.4, raw));
}

export function forecastRisk(
  history: AirReading[],
  weatherForecast: MetReading[],
  climatologicalMean: number,
  horizonDays = 7,
): RiskForecast {
  const recent = history.slice(-14);
  const baseline = ewma(recent.map((r) => r.aqi));
  const slope = slopePerDay(recent);
  const lastTs = recent.length > 0 ? recent[recent.length - 1].timestamp : Date.now();
  const startMidnight = new Date(lastTs).setHours(0, 0, 0, 0);

  const days: ForecastDay[] = [];
  const lastMet = weatherForecast.length > 0 ? weatherForecast[weatherForecast.length - 1] : undefined;

  for (let d = 0; d < horizonDays; d += 1) {
    const met = weatherForecast[d] ?? lastMet;
    const vent = met ? ventilation(met) : 1;
    const washout = met?.precipitation ? Math.max(0.55, 1 - met.precipitation / 20) : 1;
    const relax = Math.exp(-d / 4);
    const trended = baseline + slope * d * relax;
    const towardClimatology = climatologicalMean * (1 - relax);
    const dispersion = 1 / vent;

    const point = Math.max(10, Math.min(500, (trended * relax + towardClimatology) * dispersion * washout));
    const confidence = +Math.max(0.3, 0.92 - d * 0.09).toFixed(2);
    const spread = point * (0.07 + d * 0.035);

    const driver =
      washout < 0.9
        ? 'Rain washout lowers particulates'
        : vent > 1.4
          ? 'Strong ventilation disperses the load'
          : vent < 0.7
            ? 'Stagnant air traps emissions'
            : slope > 3
              ? 'Rising multi-day trend'
              : slope < -3
                ? 'Falling multi-day trend'
                : 'Near climatological normal';

    days.push({
      dayOffset: d,
      date: startMidnight + d * DAY,
      aqi: Math.round(point),
      low: Math.round(Math.max(10, point - spread)),
      high: Math.round(Math.min(500, point + spread)),
      band: bandLabel(point),
      ventilationIndex: +vent.toFixed(2),
      driver,
      confidence,
    });
  }

  const first = days[0].aqi;
  const last = days[days.length - 1].aqi;
  const delta = last - first;

  const trend: RiskForecast['trend'] =
    delta > 15 ? 'worsening' : delta < -15 ? 'improving' : 'steady';

  const peakDay = [...days].sort((a, b) => b.aqi - a.aqi)[0];

  const summary =
    trend === 'worsening'
      ? `Air quality degrades over the week, peaking at ${bandLabel(peakDay.aqi)} on day ${peakDay.dayOffset}.`
      : trend === 'improving'
        ? 'Conditions ease through the week as ventilation improves.'
        : `Largely stable near ${bandLabel(first)} for the next ${horizonDays} days.`;

  return { days, trend, peakDay, summary };
}
