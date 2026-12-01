export interface PollutantValues {
  /** PM2.5 in µg/m³ */
  pm25?: number | null;
  /** PM10 in µg/m³ */
  pm10?: number | null;
  /** NO2 in µg/m³ */
  no2?: number | null;
  /** SO2 in µg/m³ */
  so2?: number | null;
  /** CO in µg/m³ (converted once to mg/m³ inside calculateCpcbAqi) */
  co?: number | null;
  /** O3 in µg/m³ */
  o3?: number | null;
}

export interface CpcbAqiResult {
  aqi: number;
  category: string;
  dominantPollutant: string;
  subIndices: Record<string, number>;
}

interface Breakpoint {
  low: number;
  high: number;
  aqiLow: number;
  aqiHigh: number;
}

function calculateSubIndex(concentration: number, breakpoint: Breakpoint): number {
  const { low, high, aqiLow, aqiHigh } = breakpoint;

  if (concentration <= low) return aqiLow;
  if (concentration >= high) return aqiHigh;

  const index = ((aqiHigh - aqiLow) / (high - low)) * (concentration - low) + aqiLow;
  return Math.round(index);
}

function calculatePollutantAqi(concentration: number, breakpoints: Breakpoint[]): number {
  for (const breakpoint of breakpoints) {
    if (concentration >= breakpoint.low && concentration <= breakpoint.high) {
      return calculateSubIndex(concentration, breakpoint);
    }
  }

  if (concentration < breakpoints[0].low) return breakpoints[0].aqiLow;
  return breakpoints[breakpoints.length - 1].aqiHigh;
}

/*
 * CPCB AQI concentration breakpoints.
 *
 * PM2.5, PM10, NO2, SO2 and O3 are expressed in µg/m³.
 * CO input is in µg/m³ and converted to mg/m³ once inside calculateCpcbAqi().
 */
const BREAKPOINTS = {
  pm25: [
    { low: 0, high: 30, aqiLow: 0, aqiHigh: 50 },
    { low: 30, high: 60, aqiLow: 50, aqiHigh: 100 },
    { low: 60, high: 90, aqiLow: 100, aqiHigh: 200 },
    { low: 90, high: 120, aqiLow: 200, aqiHigh: 300 },
    { low: 120, high: 250, aqiLow: 300, aqiHigh: 400 },
    { low: 250, high: 500, aqiLow: 400, aqiHigh: 500 },
  ],
  pm10: [
    { low: 0, high: 50, aqiLow: 0, aqiHigh: 50 },
    { low: 50, high: 100, aqiLow: 50, aqiHigh: 100 },
    { low: 100, high: 250, aqiLow: 100, aqiHigh: 200 },
    { low: 250, high: 350, aqiLow: 200, aqiHigh: 300 },
    { low: 350, high: 430, aqiLow: 300, aqiHigh: 400 },
    { low: 430, high: 500, aqiLow: 400, aqiHigh: 500 },
  ],
  no2: [
    { low: 0, high: 40, aqiLow: 0, aqiHigh: 50 },
    { low: 40, high: 80, aqiLow: 50, aqiHigh: 100 },
    { low: 80, high: 180, aqiLow: 100, aqiHigh: 200 },
    { low: 180, high: 280, aqiLow: 200, aqiHigh: 300 },
    { low: 280, high: 400, aqiLow: 300, aqiHigh: 400 },
    { low: 400, high: 500, aqiLow: 400, aqiHigh: 500 },
  ],
  so2: [
    { low: 0, high: 40, aqiLow: 0, aqiHigh: 50 },
    { low: 40, high: 80, aqiLow: 50, aqiHigh: 100 },
    { low: 80, high: 380, aqiLow: 100, aqiHigh: 200 },
    { low: 380, high: 800, aqiLow: 200, aqiHigh: 300 },
    { low: 800, high: 1600, aqiLow: 300, aqiHigh: 400 },
    { low: 1600, high: 2000, aqiLow: 400, aqiHigh: 500 },
  ],
  co: [
    { low: 0, high: 1, aqiLow: 0, aqiHigh: 50 },
    { low: 1, high: 2, aqiLow: 50, aqiHigh: 100 },
    { low: 2, high: 10, aqiLow: 100, aqiHigh: 200 },
    { low: 10, high: 17, aqiLow: 200, aqiHigh: 300 },
    { low: 17, high: 34, aqiLow: 300, aqiHigh: 400 },
    { low: 34, high: 50, aqiLow: 400, aqiHigh: 500 },
  ],
  o3: [
    { low: 0, high: 50, aqiLow: 0, aqiHigh: 50 },
    { low: 50, high: 100, aqiLow: 50, aqiHigh: 100 },
    { low: 100, high: 168, aqiLow: 100, aqiHigh: 200 },
    { low: 168, high: 208, aqiLow: 200, aqiHigh: 300 },
    { low: 208, high: 748, aqiLow: 300, aqiHigh: 400 },
    { low: 748, high: 1000, aqiLow: 400, aqiHigh: 500 },
  ],
};

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Computes India CPCB AQI from pollutant concentrations.
 *
 * Expected input units:
 * - pm25, pm10, no2, so2, o3: µg/m³
 * - co: µg/m³ (converted exactly once here via `co / 1000` to mg/m³; callers must NOT pre-divide)
 */
export function calculateCpcbAqi(pollutants: PollutantValues): CpcbAqiResult {
  const subIndices: Record<string, number> = {};

  if (isFiniteNumber(pollutants.pm25)) {
    subIndices.pm25 = calculatePollutantAqi(pollutants.pm25, BREAKPOINTS.pm25);
  }
  if (isFiniteNumber(pollutants.pm10)) {
    subIndices.pm10 = calculatePollutantAqi(pollutants.pm10, BREAKPOINTS.pm10);
  }
  if (isFiniteNumber(pollutants.no2)) {
    subIndices.no2 = calculatePollutantAqi(pollutants.no2, BREAKPOINTS.no2);
  }
  if (isFiniteNumber(pollutants.so2)) {
    subIndices.so2 = calculatePollutantAqi(pollutants.so2, BREAKPOINTS.so2);
  }
  if (isFiniteNumber(pollutants.co)) {
    // Open-Meteo returns CO in µg/m³; CPCB breakpoints use mg/m³.
    const coMgPerM3 = pollutants.co / 1000;
    subIndices.co = calculatePollutantAqi(coMgPerM3, BREAKPOINTS.co);
  }
  if (isFiniteNumber(pollutants.o3)) {
    subIndices.o3 = calculatePollutantAqi(pollutants.o3, BREAKPOINTS.o3);
  }

  const entries = Object.entries(subIndices);
  if (entries.length === 0) {
    throw new Error('At least one finite pollutant reading is required to calculate CPCB AQI.');
  }

  const dominantEntry = entries.reduce((highest, current) =>
    current[1] > highest[1] ? current : highest,
  );

  const aqi = dominantEntry[1];
  const dominantPollutant = dominantEntry[0];

  let category = 'Good';
  if (aqi > 400) {
    category = 'Severe';
  } else if (aqi > 300) {
    category = 'Very Poor';
  } else if (aqi > 200) {
    category = 'Poor';
  } else if (aqi > 100) {
    category = 'Moderate';
  } else if (aqi > 50) {
    category = 'Satisfactory';
  }

  return {
    aqi,
    category,
    dominantPollutant,
    subIndices,
  };
}
