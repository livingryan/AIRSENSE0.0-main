import type { SourceClass } from '@/data/indiaCities';

export interface AirReading {
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
  methanePpb?: number;
  timestamp: number;
}

export interface MetReading {
  windSpeed: number;
  windDir: number;
  temperature: number;
  humidity: number;
  precipitation?: number;
  mixingHeight?: number;
  timestamp: number;
}

export interface SourceContribution {
  source: SourceClass;
  share: number;
  confidence: number;
  evidence: string[];
}

export interface SourceApportionment {
  contributions: SourceContribution[];
  dominant: SourceContribution;
  overallConfidence: number;
  windSector: string;
  note: string;
}

export interface ForecastDay {
  dayOffset: number;
  date: number;
  aqi: number;
  low: number;
  high: number;
  band: string;
  ventilationIndex: number;
  driver: string;
  confidence: number;
}

export interface RiskForecast {
  days: ForecastDay[];
  trend: 'improving' | 'steady' | 'worsening';
  peakDay: ForecastDay;
  summary: string;
}

export type AlertKind =
  | 'threshold'
  | 'rapid-rise'
  | 'forecast'
  | 'source'
  | 'vulnerable-group';

export type AlertSeverity = 'advisory' | 'warning' | 'severe' | 'emergency';

export interface Alert {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  cityId: string;
  title: string;
  detail: string;
  guidance: string;
  issuedAt: number;
  expiresAt: number;
  value?: number;
}
