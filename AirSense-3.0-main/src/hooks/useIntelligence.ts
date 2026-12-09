import { useMemo } from 'react';
import {
  analyseSource,
  evaluateAlerts,
  forecastRisk,
  type AirReading,
  type Alert,
  type MetReading,
  type RiskForecast,
  type RuleContext,
  type SourceApportionment,
} from '@/intelligence';
import type { SourceClass } from '@/data/indiaCities';

export function useSourceAnalysis(
  reading: AirReading | null,
  met: MetReading | null,
  context?: { dominantSource?: SourceClass },
): SourceApportionment | null {
  const dominantSource = context?.dominantSource;
  return useMemo(() => {
    if (!reading || !met) return null;
    return analyseSource(reading, met, dominantSource ? { dominantSource } : undefined);
  }, [reading, met, dominantSource]);
}

export function useForecast(
  history: AirReading[] | null,
  weatherForecast: MetReading[] | null,
  climatologicalMean: number,
): RiskForecast | null {
  return useMemo(() => {
    if (!history?.length || !weatherForecast?.length) return null;
    return forecastRisk(history, weatherForecast, climatologicalMean);
  }, [history, weatherForecast, climatologicalMean]);
}

export function useAlerts(
  contexts: RuleContext[],
  previousAlerts: Alert[] = [],
): Alert[] {
  return useMemo(() => evaluateAlerts(contexts, previousAlerts), [contexts, previousAlerts]);
}
