import { useEffect, useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { methaneService } from '@/services/methaneService';
import { aqiService, type AqiTrendPoint } from '@/services/aqiService';
import { weatherService, type WeatherTrendPoint } from '@/services/weatherService';
import { predictionService } from '@/services/predictionService';
import type { AqiObservation, Hotspot, PredictionResult, WeatherObservation } from '@/types';
import { RISK_COLORS } from '@/data/indiaData';
import { INDIA_CITIES, CORRIDOR_LABEL, type IndiaCity } from '@/data/indiaCities';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Panel } from '@/components/ui/Panel';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfidenceBar } from '@/components/ui/ConfidenceBar';
import { usePageTitle } from '@/hooks/usePageTitle';
import { CorridorCompare, RiskForecastStrip, type CompareRow } from '@/components/intel';
import { MethaneFluxModule } from '@/components/methane';
import { useForecast } from '@/hooks/useIntelligence';
import { COPY } from '@/config/copy';
import {
  findCityContext,
  toAirHistory,
  toMetForecast,
  toMethaneSamples,
} from '@/lib/intelligenceAdapters';

export function PredictionsPage() {
  usePageTitle('Predictions');
  const [horizon, setHorizon] = useState<'24h' | '72h' | '7d'>('7d');
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [selectedHotspot, setSelectedHotspot] = useState<Hotspot | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [trend, setTrend] = useState<{ date: string; value: number }[]>([]);
  const [aqiTrend, setAqiTrend] = useState<AqiTrendPoint[]>([]);
  const [weatherTrend, setWeatherTrend] = useState<WeatherTrendPoint[]>([]);
  const [aqiList, setAqiList] = useState<AqiObservation[]>([]);
  const [wxList, setWxList] = useState<WeatherObservation[]>([]);
  const [demoFlags, setDemoFlags] = useState({ hotspots: false, trend: false, aqi: false, weather: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const [res, aqiAll, wxAll] = await Promise.all([
        methaneService.getHotspots(),
        aqiService.getAqiObservations(),
        weatherService.getWeatherObservations(),
      ]);
      setHotspots(res.data);
      setAqiList(aqiAll.data);
      setWxList(wxAll.data);
      setSelectedHotspot(res.data[0] ?? null);
      setDemoFlags((prev) => ({ ...prev, hotspots: res.isDemo }));
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    async function analyze() {
      if (!selectedHotspot) return;
      const trendRes = await methaneService.getMethaneTrend(
        selectedHotspot.latitude,
        selectedHotspot.longitude,
        30,
        selectedHotspot.methane_index,
        42,
      );
      setTrend(trendRes.data);

      const cityQuery =
        selectedHotspot.name.split(' Zone')[0].trim() || selectedHotspot.state || 'Delhi';
      const [aqiRes, wxRes, aqiTrendRes, wxTrendRes] = await Promise.all([
        aqiService.getAqiByCity(selectedHotspot.state ?? ''),
        weatherService.getWeatherByCity(selectedHotspot.state ?? ''),
        aqiService.getAqiTrend(cityQuery, 14),
        weatherService.getWeatherTrend(cityQuery, 24),
      ]);
      setAqiTrend(aqiTrendRes.data);
      setWeatherTrend(wxTrendRes.data);

      setDemoFlags((prev) => ({
        ...prev,
        trend: trendRes.isDemo,
        aqi: aqiRes.isDemo,
        weather: wxRes.isDemo,
      }));

      const result = predictionService.predict({
        hotspot: selectedHotspot,
        aqi: aqiRes.data,
        weather: wxRes.data,
        historicalTrend: trendRes.data,
        location: selectedHotspot.name,
      });
      setPrediction(result);
    }
    analyze();
  }, [selectedHotspot]);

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
  const airHistory = useMemo(() => toAirHistory(aqiTrend), [aqiTrend]);
  const metForecast = useMemo(() => toMetForecast(weatherTrend), [weatherTrend]);
  const riskForecast = useForecast(airHistory, metForecast, cityContext?.seedAqi ?? 150);
  const methaneSamples = useMemo(() => {
    const sliceCount = horizon === '24h' ? 7 : horizon === '72h' ? 14 : 30;
    return toMethaneSamples(trend.slice(-sliceCount));
  }, [trend, horizon]);

  if (loading) return <LoadingSpinner label="Loading predictions…" />;

  const TrendIcon = prediction?.trend === 'increasing' ? TrendingUp : prediction?.trend === 'decreasing' ? TrendingDown : Minus;
  const trendColor = prediction?.trend === 'increasing' ? 'text-danger-500' : prediction?.trend === 'decreasing' ? 'text-success-500' : 'text-muted';

  const isMethaneDemo = demoFlags.hotspots || demoFlags.trend;
  const isAnyDemo = isMethaneDemo || demoFlags.aqi || demoFlags.weather;
  const demoLabel =
    isMethaneDemo && (!demoFlags.aqi || !demoFlags.weather) ? 'CH₄ catalog' : undefined;

  const compareRowsFor = (cityA: IndiaCity, cityB: IndiaCity): CompareRow[] => {
    const metricsFor = (city: IndiaCity) => {
      const obs = aqiList.find(
        (a) => a.city.toLowerCase() === city.name.toLowerCase() || a.state === city.state,
      );
      const wx = wxList.find(
        (w) => w.city.toLowerCase() === city.name.toLowerCase() || w.state === city.state,
      );
      const wind = wx?.wind_speed ?? null;
      const aqi = obs ? Math.round(obs.aqi) : city.seedAqi;
      const outlook =
        wind !== null && wind < 6
          ? 'Accumulation risk'
          : wind !== null && wind > 14
            ? 'Dispersion active'
            : 'Steady baseline';
      return {
        aqi,
        ch4: city.seedMethanePpb,
        source: COPY.sourceLabels[city.dominantSource],
        corridor: CORRIDOR_LABEL[city.corridor],
        outlook,
      };
    };
    const mA = metricsFor(cityA);
    const mB = metricsFor(cityB);
    return [
      { label: 'Current AQI', a: mA.aqi, b: mB.aqi, worseIsHigh: true },
      { label: 'CH₄ baseline (ppb)', a: mA.ch4, b: mB.ch4, worseIsHigh: true },
      { label: '7-day dispersion', a: mA.outlook, b: mB.outlook },
      { label: 'Dominant source', a: mA.source, b: mB.source },
      { label: 'Corridor', a: mA.corridor, b: mB.corridor },
    ];
  };

  return (
    <div className="page-shell space-y-5">
      <PageHeader
        title="Predictions"
        description="Environmental risk projection from historical trends and current conditions"
        meta={<MetaLine>Model v1 · trend projection</MetaLine>}
        actions={<DemoBadge show={isAnyDemo} label={demoLabel} />}
      />

      {/* Mobile swipeable hotspot pills (< lg) */}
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
        {/* Location selector */}
        <Panel flush title="Location" className="order-2 lg:order-1 self-start">
          <ul className="max-h-[280px] lg:max-h-[480px] overflow-y-auto scrollbar-thin py-1">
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
              <li className="px-5 py-8 text-center text-sm text-muted">No verified sites available</li>
            )}
          </ul>
        </Panel>

        {/* Prediction — first on mobile */}
        <div className="order-1 lg:order-2 lg:col-span-2 space-y-4">
          <RiskForecastStrip data={riskForecast} />

          {selectedHotspot && prediction ? (
            <>
              <SpotlightCard className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-panel animate-fade-up">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                  <div>
                    <p className="kicker mb-1">Prediction · {horizon} horizon</p>
                    <h2 className="font-display text-xl font-semibold tracking-tight">{selectedHotspot.name}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <SegmentedControl<'24h' | '72h' | '7d'>
                      size="sm"
                      ariaLabel="Forecast horizon"
                      value={horizon}
                      onChange={setHorizon}
                      options={[
                        { value: '24h', label: '24h' },
                        { value: '72h', label: '72h' },
                        { value: '7d', label: '7 days' },
                      ]}
                    />
                    <span className="badge badge-neutral">Rule-based model</span>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-4 border-t border-[var(--color-border)] pt-4">
                  <div>
                    <dt className="kicker mb-1">Predicted risk</dt>
                    <dd className="metric-value text-[18px] leading-none capitalize" style={{ color: RISK_COLORS[prediction.predictedRisk] }}>
                      {prediction.predictedRisk}
                    </dd>
                  </div>
                  <div>
                    <dt className="kicker mb-1">Trend</dt>
                    <dd className={`metric-value text-[15px] leading-none capitalize flex items-center gap-1 ${trendColor}`}>
                      <TrendIcon className="w-4 h-4" />
                      {prediction.trend}
                    </dd>
                  </div>
                  <div>
                    <dt className="kicker mb-1">Confidence</dt>
                    <dd className="metric-value text-[16px] leading-none">{prediction.confidence}%</dd>
                  </div>
                  <div>
                    <dt className="kicker mb-1">Model conf.</dt>
                    <dd className="metric-value text-[16px] leading-none">{prediction.modelConfidence}%</dd>
                  </div>
                </dl>

                {/* Risk band — where the projection sits on the severity scale */}
                <div className="mt-5">
                  <p className="kicker mb-2">Risk level position</p>
                  <div className="flex h-[8px] rounded-full overflow-hidden">
                    {(['low', 'moderate', 'high', 'critical'] as const).map((level) => (
                      <div
                        key={level}
                        className="h-full flex-1"
                        style={{ backgroundColor: RISK_COLORS[level], opacity: prediction.predictedRisk === level ? 0.95 : 0.22 }}
                        title={level}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between mt-1.5">
                    {(['low', 'moderate', 'high', 'critical'] as const).map((level) => (
                      <span
                        key={level}
                        className={`mono-label uppercase ${prediction.predictedRisk === level ? 'font-semibold' : 'text-muted'}`}
                        style={prediction.predictedRisk === level ? { color: RISK_COLORS[level] } : undefined}
                      >
                        {level === 'moderate' ? 'mod.' : level}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Confidence meters */}
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 mt-5">
                  <ConfidenceBar value={prediction.confidence} label="Prediction confidence" tone="violet" />
                  <ConfidenceBar value={prediction.modelConfidence} label="Model confidence" tone="violet" />
                </div>

                <div className="mt-5 p-4 surface-2 rounded-lg border border-[var(--color-border)]">
                  <p className="text-sm leading-relaxed text-secondary">{prediction.prediction}</p>
                </div>

                {prediction.contributingFactors.length > 0 && (
                  <div className="mt-4">
                    <p className="kicker mb-2">Contributing factors</p>
                    <ul className="space-y-1.5">
                      {prediction.contributingFactors.map((f, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm">
                          <span className="w-3 h-px bg-primary-500 mt-[9px] flex-shrink-0" />
                          <p className="text-secondary leading-relaxed">{f}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </SpotlightCard>

              <MethaneFluxModule
                samples={methaneSamples}
                met={metForecast}
                stationName={selectedHotspot.name}
                dataState={isMethaneDemo ? 'demo' : 'live'}
              />

              <div className="flex items-start gap-2 px-1">
                <span className="status-dot bg-warning-500 mt-[7px] flex-shrink-0" />
                <p className="text-xs text-muted leading-relaxed">
                  Trend-based projection — model confidence {prediction.modelConfidence}%.
                </p>
              </div>
            </>
          ) : (
            <Panel className="animate-fade-up">
              <EmptyState
                title="No verified observations available"
                description="Select a verified monitoring site to generate predictions."
              />
            </Panel>
          )}
        </div>
      </div>

      <section className="auto-grid" aria-label="Corridor trend comparison">
        <CorridorCompare
          defaultA={INDIA_CITIES[0]}
          defaultB={INDIA_CITIES.find((c) => c.id === 'kolkata') ?? INDIA_CITIES[1]}
          rowsFor={compareRowsFor}
        />
      </section>
    </div>
  );
}

