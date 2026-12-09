import { useMemo } from 'react';
import {
  analyseMethaneFlux,
  detectPlumeEvents,
  type MethaneFluxAnalysis,
  type MethaneSample,
  type MetReading,
  type PlumeEvent,
} from '@/intelligence';

export interface MethaneIntelligence {
  analysis: MethaneFluxAnalysis | null;
  events: PlumeEvent[];
}

export function useMethaneIntelligence(
  samples: MethaneSample[] | null,
  met: MetReading[] = [],
): MethaneIntelligence {
  return useMemo(() => {
    if (!samples?.length) return { analysis: null, events: [] };
    const analysis = analyseMethaneFlux(samples, met);
    return {
      analysis,
      events: analysis ? detectPlumeEvents(analysis.points) : [],
    };
  }, [samples, met]);
}
