import type {
  AirReading,
  Alert,
  AlertSeverity,
  RiskForecast,
  SourceApportionment,
} from './types';
import { COPY } from '@/config/copy';

const HOUR = 3_600_000;

export interface RuleContext {
  cityId: string;
  cityName: string;
  current: AirReading;
  previous?: AirReading;
  forecast?: RiskForecast;
  source?: SourceApportionment;
  now: number;
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  advisory: 0,
  warning: 1,
  severe: 2,
  emergency: 3,
};

function severityForAqi(aqi: number): AlertSeverity {
  if (aqi > 400) return 'emergency';
  if (aqi > 300) return 'severe';
  if (aqi > 200) return 'warning';
  return 'advisory';
}

function guidanceFor(severity: AlertSeverity): string {
  switch (severity) {
    case 'emergency':
      return 'Avoid outdoor exertion. Keep windows shut, use filtration and wear N95 protection outdoors.';
    case 'severe':
      return 'Sensitive groups stay indoors; everyone should limit prolonged outdoor activity.';
    case 'warning':
      return 'Reduce outdoor exertion and watch for worsening conditions.';
    default:
      return 'Air is acceptable for most people; sensitive groups should monitor changes.';
  }
}

type Rule = (ctx: RuleContext) => Alert[];

const thresholdRule: Rule = (ctx) => {
  if (ctx.current.aqi <= 200) return [];
  const severity = severityForAqi(ctx.current.aqi);

  return [{
    id: `${ctx.cityId}:threshold`,
    kind: 'threshold',
    severity,
    cityId: ctx.cityId,
    title: `${ctx.cityName} · AQI ${Math.round(ctx.current.aqi)}`,
    detail: `Current AQI is in the ${severity} range.`,
    guidance: guidanceFor(severity),
    issuedAt: ctx.now,
    expiresAt: ctx.now + 6 * HOUR,
    value: Math.round(ctx.current.aqi),
  }];
};

const rapidRiseRule: Rule = (ctx) => {
  if (!ctx.previous) return [];
  const jump = ctx.current.aqi - ctx.previous.aqi;
  if (jump < 60) return [];

  return [{
    id: `${ctx.cityId}:rapid-rise`,
    kind: 'rapid-rise',
    severity: ctx.current.aqi > 300 ? 'severe' : 'warning',
    cityId: ctx.cityId,
    title: `${ctx.cityName} · rising fast`,
    detail: `AQI rose ${Math.round(jump)} points in 24h and is now ${Math.round(ctx.current.aqi)}.`,
    guidance: 'Deterioration is under way; check the 24h forecast before planning outdoor activity.',
    issuedAt: ctx.now,
    expiresAt: ctx.now + 4 * HOUR,
    value: Math.round(jump),
  }];
};

const forecastRule: Rule = (ctx) => {
  if (!ctx.forecast || ctx.current.aqi > 200) return [];
  const bad = ctx.forecast.days.slice(1, 4).find((d) => d.aqi > 250);
  if (!bad) return [];

  return [{
    id: `${ctx.cityId}:forecast`,
    kind: 'forecast',
    severity: 'advisory',
    cityId: ctx.cityId,
    title: `${ctx.cityName} · deterioration expected`,
    detail: `Forecast reaches AQI ${bad.aqi} (${bad.band}) in ${bad.dayOffset} day(s). Driver: ${bad.driver.toLowerCase()}.`,
    guidance: 'Plan outdoor activity before the window closes.',
    issuedAt: ctx.now,
    expiresAt: bad.date,
    value: bad.aqi,
  }];
};

const sourceRule: Rule = (ctx) => {
  if (!ctx.source || ctx.current.aqi <= 200 || ctx.source.overallConfidence < 0.6) return [];
  const dominant = ctx.source.dominant;

  return [{
    id: `${ctx.cityId}:source`,
    kind: 'source',
    severity: 'warning',
    cityId: ctx.cityId,
    title: `${ctx.cityName} · ${COPY.sourceLabels[dominant.source]} driving the load`,
    detail: `${(dominant.share * 100).toFixed(0)}% apportioned to ${COPY.sourceLabels[dominant.source].toLowerCase()} with ${(ctx.source.overallConfidence * 100).toFixed(0)}% confidence.`,
    guidance: dominant.evidence[0] ?? 'Dominant source identified; mitigation should target that source class.',
    issuedAt: ctx.now,
    expiresAt: ctx.now + 6 * HOUR,
  }];
};

const vulnerableRule: Rule = (ctx) => {
  if (ctx.current.aqi <= 150 || ctx.current.aqi > 200) return [];

  return [{
    id: `${ctx.cityId}:vulnerable`,
    kind: 'vulnerable-group',
    severity: 'advisory',
    cityId: ctx.cityId,
    title: `${ctx.cityName} · sensitive-group advisory`,
    detail: `AQI ${Math.round(ctx.current.aqi)} affects children, older adults and people with respiratory conditions.`,
    guidance: 'Sensitive groups should limit prolonged outdoor exertion.',
    issuedAt: ctx.now,
    expiresAt: ctx.now + 6 * HOUR,
    value: Math.round(ctx.current.aqi),
  }];
};

const RULES: Rule[] = [
  thresholdRule,
  rapidRiseRule,
  forecastRule,
  sourceRule,
  vulnerableRule,
];

export function evaluateAlerts(
  contexts: RuleContext[],
  previousAlerts: Alert[] = [],
  cooldownMs = 3 * HOUR,
): Alert[] {
  const prior = new Map(previousAlerts.map((a) => [a.id, a]));
  const out: Alert[] = [];

  for (const ctx of contexts) {
    for (const rule of RULES) {
      for (const candidate of rule(ctx)) {
        const existing = prior.get(candidate.id);
        if (
          existing &&
          ctx.now - existing.issuedAt < cooldownMs &&
          SEVERITY_RANK[candidate.severity] <= SEVERITY_RANK[existing.severity]
        ) {
          continue;
        }
        out.push(candidate);
      }
    }
  }

  return out.sort(
    (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || b.issuedAt - a.issuedAt,
  );
}
