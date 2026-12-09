import { useEffect, useMemo, useState } from 'react';
import { methaneService } from '@/services/methaneService';
import { aqiService } from '@/services/aqiService';
import { weatherService } from '@/services/weatherService';
import { aiService } from '@/services/aiService';
import type { Hotspot, AqiObservation, WeatherObservation, AIAnalysisResult } from '@/types';
import { SOURCE_TYPE_LABELS, RISK_COLORS, SOURCE_CONTEXTS } from '@/data/indiaData';
import { INDIA_CITIES, CORRIDOR_LABEL, type IndiaCity } from '@/data/indiaCities';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Panel } from '@/components/ui/Panel';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfidenceBar } from '@/components/ui/ConfidenceBar';
import { usePageTitle } from '@/hooks/usePageTitle';
import {
  CorridorCompare,
  PollutionRose,
  SourceApportionmentPanel,
  type CompareRow,
  type RoseSample,
} from '@/components/intel';
import { analyseSource } from '@/intelligence';
import { useSourceAnalysis } from '@/hooks/useIntelligence';
import {
  findCityContext,
  sourceTypeToClass,
  toAirReading,
  toMetReading,
} from '@/lib/intelligenceAdapters';
import { COPY } from '@/config/copy';

export function SourceAnalysisPage() {
  usePageTitle('Source analysis');
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [aqiData, setAqiData] = useState<AqiObservation[]>([]);
  const [weatherData, setWeatherData] = useState<WeatherObservation[]>([]);
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null);
  const [hoveredSource, setHoveredSource] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [demoFlags, setDemoFlags] = useState({ hotspots: false, aqi: false, weather: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [hsRes, aqiRes, wxRes] = await Promise.all([
        methaneService.getHotspots(),
        aqiService.getAqiObservations(),
        weatherService.getWeatherObservations(),
      ]);
      setHotspots(hsRes.data);
      setAqiData(aqiRes.data);
      setWeatherData(wxRes.data);
      setDemoFlags({ hotspots: hsRes.isDemo, aqi: aqiRes.isDemo, weather: wxRes.isDemo });
      setSelectedHotspot(hsRes.data[0] ?? null);
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    if (selectedHotspot) {
      const result = aiService.analyze({
        hotspot: selectedHotspot,
        aqi: aqiData.find((a) => a.state === selectedHotspot.state) ?? null,
        weather: weatherData.find((w) => w.state === selectedHotspot.state) ?? null,
      });
      setAnalysis(result);
    }
  }, [selectedHotspot, aqiData, weatherData]);

  const matchedAqi = useMemo(() => {
    if (!selectedHotspot) return null;
    const baseName = selectedHotspot.name.split(' Zone')[0].trim().toLowerCase();
    return (
      aqiData.find(
        (a) => a.city.toLowerCase() === baseName || (selectedHotspot.state && a.state === selectedHotspot.state),
      ) ?? null
    );
  }, [selectedHotspot, aqiData]);

  const matchedWeather = useMemo(() => {
    if (!selectedHotspot) return null;
    const baseName = selectedHotspot.name.split(' Zone')[0].trim().toLowerCase();
    return (
      weatherData.find(
        (w) => w.city.toLowerCase() === baseName || (selectedHotspot.state && w.state === selectedHotspot.state),
      ) ?? null
    );
  }, [selectedHotspot, weatherData]);

  const cityContext = useMemo(
    () =>
      selectedHotspot
        ? findCityContext(
            selectedHotspot.name,
            selectedHotspot.state,
            selectedHotspot.latitude,
            selectedHotspot.longitude,
          )
        : undefined,
    [selectedHotspot],
  );

  const airReading = useMemo(
    () => toAirReading(matchedAqi, selectedHotspot),
    [matchedAqi, selectedHotspot],
  );
  const metReading = useMemo(() => toMetReading(matchedWeather), [matchedWeather]);
  const apportionment = useSourceAnalysis(airReading, metReading, {
    dominantSource:
      sourceTypeToClass(selectedHotspot?.probable_source) ?? cityContext?.dominantSource,
  });

  const methaneRoseSamples = useMemo<RoseSample[]>(() => {
    const out: RoseSample[] = [];
    for (const h of hotspots) {
      const wx = weatherData.find(
        (w) =>
          (h.state && w.state === h.state) ||
          h.name.toLowerCase().includes(w.city.toLowerCase()),
      );
      if (wx && typeof wx.wind_direction === 'number' && Number.isFinite(wx.wind_direction)) {
        out.push({
          windDir: wx.wind_direction,
          value: Math.max(0, h.methane_index - 1900),
        });
      }
    }
    return out;
  }, [hotspots, weatherData]);

  const compareRowsFor = (cityA: IndiaCity, cityB: IndiaCity): CompareRow[] => {
    const snapshotFor = (city: IndiaCity) => {
      const aqiObs = aqiData.find(
        (a) => a.city.toLowerCase() === city.name.toLowerCase() || a.state === city.state,
      );
      const wxObs = weatherData.find(
        (w) => w.city.toLowerCase() === city.name.toLowerCase() || w.state === city.state,
      );
      const hs = hotspots.find(
        (h) => h.name.toLowerCase().includes(city.name.toLowerCase()) || h.state === city.state,
      );
      const reading = toAirReading(aqiObs, hs);
      const met = toMetReading(wxObs);
      const src =
        reading && met ? analyseSource(reading, met, { dominantSource: city.dominantSource }) : null;
      return {
        aqi: aqiObs ? Math.round(aqiObs.aqi) : city.seedAqi,
        methane: hs ? Math.round(hs.methane_index) : city.seedMethanePpb,
        source: src ? COPY.sourceLabels[src.dominant.source] : COPY.sourceLabels[city.dominantSource],
        wind: wxObs?.wind_speed != null ? `${Math.round(wxObs.wind_speed)} km/h` : '—',
        corridor: CORRIDOR_LABEL[city.corridor],
      };
    };
    const sA = snapshotFor(cityA);
    const sB = snapshotFor(cityB);
    return [
      { label: 'AQI', a: sA.aqi, b: sB.aqi, worseIsHigh: true },
      { label: 'CH₄ (ppb)', a: sA.methane, b: sB.methane, worseIsHigh: true },
      { label: 'Dominant source', a: sA.source, b: sB.source },
      { label: 'Wind', a: sA.wind, b: sB.wind },
      { label: 'Corridor', a: sA.corridor, b: sB.corridor },
    ];
  };

  if (loading) return <LoadingSpinner label="Loading source analysis…" />;

  const sources = analysis?.probableSources ?? [];
  const maxProb = Math.max(...sources.map((s) => s.probability), 1);
  const isAnyDemo = demoFlags.hotspots || demoFlags.aqi || demoFlags.weather;
  const hasLiveWeatherOrAqi = !demoFlags.aqi || !demoFlags.weather;
  const demoLabel = demoFlags.hotspots && hasLiveWeatherOrAqi ? 'CH₄ catalog' : undefined;

  return (
    <div className="page-shell space-y-5">
      <PageHeader
        title="Source analysis"
        description="Probable methane emission source attribution for each hotspot"
        meta={<MetaLine>Rule-based model v1</MetaLine>}
        actions={<DemoBadge show={isAnyDemo} label={demoLabel} />}
      />

      {/* Mobile swipeable hotspot selector (< lg) */}
      {hotspots.length > 0 && (
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
          {hotspots.map((h) => {
            const active = selectedHotspot?.id === h.id;
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedHotspot(h)}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                  active
                    ? 'border-[var(--color-primary-bg)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-semibold'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-secondary'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: RISK_COLORS[h.risk_level] }} />
                <span>{h.name.split(',')[0]}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hotspot selector */}
        <Panel flush title="Hotspots" className="order-2 lg:order-1 self-start">
          <ul className="max-h-[280px] lg:max-h-[520px] overflow-y-auto scrollbar-thin py-1">
            {hotspots.map((h) => {
              const isActive = selectedHotspot?.id === h.id;
              return (
                <li key={h.id}>
                  <button
                    onClick={() => setSelectedHotspot(h)}
                    className={`w-full flex items-center justify-between px-5 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-[var(--color-primary-soft)]' : 'hover:bg-[var(--color-surface-2)]'
                    }`}
                  >
                    <span className="min-w-0">
                      <p className={`text-[13px] font-medium truncate ${isActive ? 'text-[var(--color-primary-text)]' : ''}`}>{h.name}</p>
                      <p className="mono-label uppercase text-muted">{h.hotspot_code}</p>
                    </span>
                    <span className="status-dot flex-shrink-0 ml-3" style={{ backgroundColor: RISK_COLORS[h.risk_level] }} />
                  </button>
                </li>
              );
            })}
            {hotspots.length === 0 && (
              <li className="px-5 py-8 text-center text-sm text-muted">No verified hotspots available</li>
            )}
          </ul>
        </Panel>

        {/* Analysis — first on mobile */}
        <div className="order-1 lg:order-2 lg:col-span-2 space-y-4">
          <SourceApportionmentPanel data={apportionment} />
          <p className="text-xs text-muted px-1">{COPY.source.methodNote}</p>

          {selectedHotspot && analysis ? (
            <>
              <Panel className="animate-fade-up">
                <div className="flex items-start justify-between mb-5">
                  <div>
                    <p className="kicker mb-1">Attribution profile</p>
                    <h2 className="text-xl font-semibold tracking-tight">{selectedHotspot.name}</h2>
                    <p className="text-[13px] text-secondary mt-0.5">{selectedHotspot.state}</p>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="status-dot" style={{ backgroundColor: RISK_COLORS[analysis.riskLevel] }} />
                    <span className="text-[13px] capitalize font-medium" style={{ color: RISK_COLORS[analysis.riskLevel] }}>
                      {analysis.riskLevel} risk
                    </span>
                    <span className="mono-label uppercase text-muted ml-2">{analysis.confidence}% conf.</span>
                  </div>
                </div>

                {/* Ranked probability list — single hue, no rainbow */}
                <p className="kicker mb-3">Probable sources</p>
                <ul className="space-y-3">
                  {sources.map((s, i) => {
                    const context = SOURCE_CONTEXTS[s.source as keyof typeof SOURCE_CONTEXTS];
                    const contextText = Array.isArray(context) ? context[0] : context;
                    return (
                      <li
                        key={s.source}
                        onMouseEnter={() => setHoveredSource(s.source)}
                        onMouseLeave={() => setHoveredSource(null)}
                        className="transition-opacity duration-200"
                        style={{
                          opacity: hoveredSource && hoveredSource !== s.source ? 0.42 : 1,
                        }}
                      >
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className={`text-[13px] ${i === 0 ? 'font-medium' : 'text-secondary'}`}>
                            {SOURCE_TYPE_LABELS[s.source]}
                            {i === 0 && <span className="mono-label uppercase text-muted ml-2">Leading</span>}
                          </span>
                          <span className="metric-value text-[13px]">{s.probability}%</span>
                        </div>
                        <div className="h-[5px] rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-prediction-500 transition-[width] duration-500"
                            style={{
                              width: `${(s.probability / maxProb) * 100}%`,
                              opacity: i === 0 ? 1 : 0.45 + (0.55 * (sources.length - i)) / sources.length,
                            }}
                          />
                        </div>
                        {i === 0 && contextText && (
                          <p className="text-[11.5px] text-muted mt-1.5 leading-relaxed">
                            Typical indicators — {contextText}.
                          </p>
                        )}
                      </li>
                    );
                  })}
                  {sources.length === 0 && (
                    <li className="text-sm text-muted py-6 text-center">No attribution available for this site.</li>
                  )}
                </ul>

                {/* Detection confidence meter */}
                {analysis && (
                  <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
                    <ConfidenceBar value={analysis.confidence} label="Detection confidence" tone="violet" />
                  </div>
                )}
              </Panel>

              <Panel title="Attribution summary" className="animate-fade-up">
                <ul className="space-y-2.5">
                  {analysis.insights.map((insight, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm">
                      <span className="w-3 h-px bg-primary-500 mt-[9px] flex-shrink-0" />
                      <p className="text-secondary leading-relaxed">{insight}</p>
                    </li>
                  ))}
                </ul>
                {analysis.contributingFactors.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-[var(--color-border)]">
                    <p className="kicker mb-2.5">Contributing factors</p>
                    <div className="flex flex-wrap gap-1.5">
                      {analysis.contributingFactors.map((f, i) => (
                        <span key={i} className="badge badge-violet">{f}</span>
                      ))}
                    </div>
                  </div>
                )}
              </Panel>

              {/* Provenance footer */}
              <p className="text-xs text-muted px-1">
                Model <span className="font-mono">{analysis?.modelVersion ?? 'rule-based-v1'}</span> · inputs: hotspot + AQI + weather ·{' '}
                {isAnyDemo
                  ? demoFlags.hotspots && hasLiveWeatherOrAqi
                    ? 'simulated methane hotspots + live Open-Meteo AQI/weather'
                    : 'demo reference dataset'
                  : 'verified observations'}
              </p>
            </>
          ) : (
            <Panel className="animate-fade-up">
              <EmptyState
                title="No verified observations available"
                description="Select a verified hotspot to view source attribution."
              />
            </Panel>
          )}
        </div>
      </div>

      <section className="auto-grid" aria-label="Wind sector and corridor comparison">
        <PollutionRose samples={methaneRoseSamples} metric="CH₄ anomaly" />
        <CorridorCompare
          defaultA={INDIA_CITIES[0]}
          defaultB={INDIA_CITIES.find((c) => c.id === 'mumbai') ?? INDIA_CITIES[1]}
          rowsFor={compareRowsFor}
        />
      </section>
    </div>
  );
}
