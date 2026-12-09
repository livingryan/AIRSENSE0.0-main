import type { SourceClass } from '@/data/indiaCities';
import type { AirReading, MetReading, SourceApportionment, SourceContribution } from './types';
import { COPY } from '@/config/copy';

const SOURCES: SourceClass[] = [
  'agriculture',
  'livestock',
  'landfill',
  'wastewater',
  'oil-gas',
  'coal-mining',
  'wetlands',
  'industrial',
  'transport',
];

function windSector(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

function season(ts: number): 'stubble' | 'winter' | 'premonsoon' | 'monsoon' {
  const m = new Date(ts).getMonth();
  if (m === 9 || m === 10) return 'stubble';
  if (m === 11 || m === 0 || m === 1) return 'winter';
  if (m >= 2 && m <= 5) return 'premonsoon';
  return 'monsoon';
}

function daypart(ts: number): 'morning-peak' | 'day' | 'evening-peak' | 'night' {
  const h = new Date(ts).getHours();
  if (h >= 7 && h <= 10) return 'morning-peak';
  if (h >= 17 && h <= 21) return 'evening-peak';
  if (h >= 22 || h <= 5) return 'night';
  return 'day';
}

interface Evidence {
  add: number;
  reason: string;
}

export function analyseSource(
  reading: AirReading,
  met: MetReading,
  context?: {
    dominantSource?: SourceClass;
    corridorBias?: Partial<Record<SourceClass, number>>;
  },
): SourceApportionment {
  const scores: Record<SourceClass, number> = {
    agriculture: 0,
    livestock: 0,
    landfill: 0,
    wastewater: 0,
    'oil-gas': 0,
    'coal-mining': 0,
    wetlands: 0,
    industrial: 0,
    transport: 0,
  };
  const evidence: Record<SourceClass, string[]> = {
    agriculture: [],
    livestock: [],
    landfill: [],
    wastewater: [],
    'oil-gas': [],
    'coal-mining': [],
    wetlands: [],
    industrial: [],
    transport: [],
  };

  const push = (source: SourceClass, ev: Evidence) => {
    scores[source] += ev.add;
    if (ev.add >= 0.4 && ev.reason) evidence[source].push(ev.reason);
  };

  const pmRatio = reading.pm10 > 0 ? reading.pm25 / reading.pm10 : 0.5;
  const coHigh = reading.co >= 1.2;
  const so2High = reading.so2 >= 20;
  const no2High = reading.no2 >= 40;
  const o3High = reading.o3 >= 100;
  const methane = reading.methanePpb ?? 1900;
  const methaneAnomaly = methane - 1900;

  if (pmRatio > 0.6) {
    push('transport', { add: 1.1, reason: `Fine-particle fraction ${(pmRatio * 100).toFixed(0)}% signals combustion` });
    push('industrial', { add: 0.7, reason: '' });
    push('agriculture', { add: 0.6, reason: '' });
  } else if (pmRatio < 0.4) {
    push('industrial', { add: 0.6, reason: 'Coarse-dominant particles point to dust, process or construction load' });
  }

  if (no2High) {
    push('transport', { add: 1.3, reason: `NO₂ at ${reading.no2.toFixed(0)} µg/m³ — tailpipe and combustion signature` });
    push('industrial', { add: 0.6, reason: '' });
  }

  if (so2High) {
    push('coal-mining', { add: 1.4, reason: `SO₂ at ${reading.so2.toFixed(0)} µg/m³ — coal or thermal signature` });
    push('industrial', { add: 0.9, reason: 'Elevated SO₂ is consistent with industrial process emissions' });
    push('oil-gas', { add: 0.5, reason: '' });
  }

  if (coHigh) {
    push('agriculture', { add: 1.0, reason: `CO at ${reading.co.toFixed(1)} mg/m³ — incomplete combustion` });
    push('transport', { add: 0.7, reason: '' });
  }

  if (o3High && daypart(reading.timestamp) === 'day') {
    push('transport', { add: 0.6, reason: `Daytime O₃ at ${reading.o3.toFixed(0)} µg/m³ points to precursor-rich urban air` });
    push('industrial', { add: 0.4, reason: '' });
  }

  if (methaneAnomaly > 120) {
    const strong = methaneAnomaly > 300;
    push('landfill', { add: strong ? 1.3 : 0.8, reason: `CH₄ +${methaneAnomaly.toFixed(0)} ppb over background` });
    push('wetlands', { add: 0.7, reason: '' });
    push('livestock', { add: 0.7, reason: '' });
    push('wastewater', { add: 0.6, reason: '' });
    push('oil-gas', {
      add: strong ? 0.9 : 0.4,
      reason: strong ? 'Sharp methane spike is also consistent with fugitive gas or flaring' : '',
    });
    if (!no2High) {
      push('agriculture', { add: 0.6, reason: 'High methane with low NO₂ favours biogenic over combustion' });
    }
  }

  const sector = windSector(met.windDir);
  if (met.windSpeed < 6) {
    push('transport', { add: 0.5, reason: `Light wind (${met.windSpeed.toFixed(0)} km/h) traps local emissions` });
    push('industrial', { add: 0.4, reason: '' });
  }

  const szn = season(reading.timestamp);
  if (szn === 'stubble') {
    push('agriculture', { add: 1.5, reason: 'Oct–Nov residue-burning window active across the northern belt' });
  }
  if (szn === 'winter') {
    push('transport', { add: 0.5, reason: 'Winter inversions concentrate surface traffic emissions' });
    push('landfill', { add: 0.3, reason: '' });
  }
  if (szn === 'monsoon') {
    push('wetlands', { add: 0.8, reason: 'Monsoon flooding of paddy and wetlands raises methane flux' });
  }

  if (context?.dominantSource) {
    push(context.dominantSource, {
      add: 1.0,
      reason: `Station sits in a ${COPY.sourceLabels[context.dominantSource]} corridor`,
    });
  }

  if (context?.corridorBias) {
    for (const [source, weight] of Object.entries(context.corridorBias)) {
      scores[source as SourceClass] += weight ?? 0;
    }
  }

  const temp = 1.35;
  const exps = SOURCES.map((s) => Math.exp(scores[s] / temp));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;

  const contributions: SourceContribution[] = SOURCES.map((s, i) => {
    const share = exps[i] / sum;
    const evCount = evidence[s].length;
    return {
      source: s,
      share,
      confidence: +Math.min(1, share * 2.2 + evCount * 0.12).toFixed(2),
      evidence: evidence[s].slice(0, 3),
    };
  })
    .filter((c) => c.share > 0.02)
    .sort((a, b) => b.share - a.share);

  const dominant = contributions[0];
  const second = contributions[1]?.share ?? 0;
  const separation = dominant.share - second;

  const overallConfidence = +Math.min(
    1,
    0.4 + separation * 1.6 + dominant.evidence.length * 0.08,
  ).toFixed(2);

  return {
    contributions,
    dominant,
    overallConfidence,
    windSector: sector,
    note: `${COPY.sourceLabels[dominant.source]} leads at ${(dominant.share * 100).toFixed(0)}% with ${sector} flow. ${COPY.source.methodNote}`,
  };
}
