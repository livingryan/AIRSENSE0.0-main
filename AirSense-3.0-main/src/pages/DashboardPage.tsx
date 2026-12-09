import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { usePageTitle } from '@/hooks/usePageTitle';
import { methaneService, type MethaneTrendPoint } from '@/services/methaneService';
import { alertService } from '@/services/alertService';
import { aqiService, type AqiTrendPoint } from '@/services/aqiService';
import { weatherService, type WeatherTrendPoint } from '@/services/weatherService';
import type {
  Hotspot,
  EnvironmentalAlert,
  AqiObservation,
  WeatherObservation,
  MethaneObservation,
} from '@/types';
import { timeAgo } from '@/lib/format';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SeverityBadge } from '@/components/ui/Badges';
import { DataStateBadge, type DataState } from '@/components/ui/DataStateBadge';
import {
  AlertConsole,
  ExposureEstimator,
  MissionTelemetryRail,
  PollutionRose,
  RiskForecastStrip,
  SignalRadar,
  SourceApportionmentPanel,
  type RoseSample,
} from '@/components/intel';
import { MethaneFluxModule } from '@/components/methane';
import { SegmentedScroller } from '@/components/mobile';
import { DataFieldBackdrop, PlumeRibbon } from '@/components/future';
import { useAlerts, useForecast, useSourceAnalysis } from '@/hooks/useIntelligence';
import { useIsMobile } from '@/hooks/useMediaQuery';
import {
  findCityContext,
  sourceTypeToClass,
  toAirHistory,
  toAirReading,
  toMetForecast,
  toMethaneSamples,
  toMetReading,
} from '@/lib/intelligenceAdapters';
import { COPY } from '@/config/copy';

type TimeRange = '24h' | '7d' | '30d';
type AlertFilter = 'all' | 'critical' | 'warning' | 'nominal';
type HeroFocus = 'peak' | 'latest';
type IntelligenceView = 'methane' | 'sources' | 'forecast' | 'rose' | 'exposure' | 'alerts';

export function DashboardPage() {
  usePageTitle('Dashboard');
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [activeRange, setActiveRange] = useState<TimeRange>('24h');
  const [activeView, setActiveView] = useState<IntelligenceView>('methane');
  const [filterPriority, setFilterPriority] = useState<AlertFilter>('all');
  const [heroFocus, setHeroFocus] = useState<HeroFocus>('peak');
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [methaneObservations, setMethaneObservations] = useState<MethaneObservation[]>([]);
  const [alerts, setAlerts] = useState<EnvironmentalAlert[]>([]);
  const [aqiObservations, setAqiObservations] = useState<AqiObservation[]>([]);
  const [weatherObservations, setWeatherObservations] = useState<WeatherObservation[]>([]);
  const [trend, setTrend] = useState<MethaneTrendPoint[]>([]);
  const [aqiTrend, setAqiTrend] = useState<AqiTrendPoint[]>([]);
  const [weatherTrend, setWeatherTrend] = useState<WeatherTrendPoint[]>([]);
  const [ackedIds, setAckedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [demoFlags, setDemoFlags] = useState({
    hotspots: false,
    observations: false,
    alerts: false,
    trend: false,
    aqi: false,
    weather: false,
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [hsRes, obsRes, alRes, aqiRes, wxRes] = await Promise.all([
          methaneService.getHotspots(),
          methaneService.getMethaneObservations(60),
          alertService.getAlerts(),
          aqiService.getAqiObservations(),
          weatherService.getWeatherObservations(),
        ]);
        setHotspots(hsRes.data);
        setMethaneObservations(obsRes.data);
        setAlerts(alRes.data);
        setAqiObservations(aqiRes.data);
        setWeatherObservations(wxRes.data);
        setDemoFlags((prev) => ({
          ...prev,
          hotspots: hsRes.isDemo,
          observations: obsRes.isDemo,
          alerts: alRes.isDemo,
          aqi: aqiRes.isDemo,
          weather: wxRes.isDemo,
        }));
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  useEffect(() => {
    async function loadTrend() {
      const days = activeRange === '24h' ? 1 : activeRange === '7d' ? 7 : 30;
      const res = await methaneService.getMethaneTrend(0, 0, days);
      setTrend(res.data);
      setDemoFlags((prev) => ({ ...prev, trend: res.isDemo }));
    }
    loadTrend();
  }, [activeRange]);

  const hasLiveOpenMeteo = !demoFlags.aqi || !demoFlags.weather;

  const liveLastUpdated = useMemo(() => {
    const timestamps: string[] = [];
    if (!demoFlags.aqi) {
      for (const a of aqiObservations) {
        if (a.observed_at) timestamps.push(a.observed_at);
      }
    }
    if (!demoFlags.weather) {
      for (const w of weatherObservations) {
        if (w.observed_at) timestamps.push(w.observed_at);
      }
    }
    if (timestamps.length === 0) return null;
    timestamps.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    return timestamps[0];
  }, [aqiObservations, weatherObservations, demoFlags.aqi, demoFlags.weather]);

  const peakMethane = useMemo(() => {
    if (hotspots.length === 0) return null;
    return Math.max(...hotspots.map((h) => h.methane_index));
  }, [hotspots]);

  const peakHotspot = useMemo(() => {
    if (peakMethane === null) return null;
    return hotspots.find((h) => h.methane_index === peakMethane) ?? null;
  }, [hotspots, peakMethane]);

  const latestHotspot = hotspots[0] ?? null;

  const filteredLogs = alerts
    .filter((log) => {
      if (filterPriority === 'all') return true;
      if (filterPriority === 'critical') return log.severity === 'critical';
      if (filterPriority === 'warning') return log.severity === 'high' || log.severity === 'medium';
      if (filterPriority === 'nominal') return log.severity === 'low';
      return true;
    })
    .slice(0, 6);

  const focusHotspot = heroFocus === 'peak' ? peakHotspot ?? latestHotspot : latestHotspot ?? peakHotspot;

  const focusCityContext = useMemo(
    () =>
      findCityContext(
        focusHotspot?.name,
        focusHotspot?.state,
        focusHotspot?.latitude,
        focusHotspot?.longitude,
      ),
    [focusHotspot],
  );

  const focusCityName =
    focusCityContext?.name ?? focusHotspot?.state ?? aqiObservations[0]?.city ?? 'Delhi';

  useEffect(() => {
    let active = true;
    async function loadIntelTrends() {
      const [aqiTrendRes, wxTrendRes] = await Promise.all([
        aqiService.getAqiTrend(focusCityName, 14),
        weatherService.getWeatherTrend(focusCityName, 24),
      ]);
      if (!active) return;
      setAqiTrend(aqiTrendRes.data);
      setWeatherTrend(wxTrendRes.data);
    }
    loadIntelTrends();
    return () => {
      active = false;
    };
  }, [focusCityName]);

  const focusAqiObs = useMemo(
    () =>
      aqiObservations.find(
        (a) =>
          a.city.toLowerCase() === focusCityName.toLowerCase() ||
          (focusHotspot?.state && a.state === focusHotspot.state),
      ) ??
      aqiObservations[0] ??
      null,
    [aqiObservations, focusCityName, focusHotspot],
  );

  const focusWeatherObs = useMemo(
    () =>
      weatherObservations.find(
        (w) =>
          w.city.toLowerCase() === focusCityName.toLowerCase() ||
          (focusHotspot?.state && w.state === focusHotspot.state),
      ) ??
      weatherObservations[0] ??
      null,
    [weatherObservations, focusCityName, focusHotspot],
  );

  const currentReading = useMemo(
    () => toAirReading(focusAqiObs, focusHotspot),
    [focusAqiObs, focusHotspot],
  );
  const currentMet = useMemo(() => toMetReading(focusWeatherObs), [focusWeatherObs]);
  const airHistory = useMemo(() => toAirHistory(aqiTrend), [aqiTrend]);
  const metForecast = useMemo(() => toMetForecast(weatherTrend), [weatherTrend]);

  const source = useSourceAnalysis(currentReading, currentMet, {
    dominantSource:
      focusCityContext?.dominantSource ?? sourceTypeToClass(focusHotspot?.probable_source),
  });
  const forecast = useForecast(
    airHistory,
    metForecast,
    focusCityContext?.seedAqi ?? currentReading?.aqi ?? 140,
  );
  const alertContexts = useMemo(
    () =>
      currentReading
        ? [
            {
              cityId: focusCityContext?.id ?? 'national',
              cityName: focusCityContext?.name ?? focusHotspot?.name ?? 'India field',
              current: currentReading,
              previous: airHistory.length >= 2 ? airHistory[airHistory.length - 2] : undefined,
              forecast: forecast ?? undefined,
              source: source ?? undefined,
              now: currentReading.timestamp,
            },
          ]
        : [],
    [currentReading, focusCityContext, focusHotspot, airHistory, forecast, source],
  );
  const computedAlerts = useAlerts(alertContexts);
  const intelAlerts = useMemo(
    () => computedAlerts.filter((a) => !ackedIds.includes(a.id)),
    [computedAlerts, ackedIds],
  );

  const methaneFluxSamples = useMemo(() => {
    const windowMs = (activeRange === '24h' ? 1 : activeRange === '7d' ? 7 : 30) * 86_400_000;
    const rawPool =
      activeRange === '24h'
        ? [...methaneObservations, ...hotspots]
        : [...methaneObservations, ...hotspots, ...trend];
    const all = toMethaneSamples(rawPool);
    if (!all.length) return [];
    const latestTs = all[all.length - 1].timestamp;
    const inWindow = all.filter((s) => s.timestamp >= latestTs - windowMs);
    return inWindow.length >= 6 ? inWindow : all;
  }, [activeRange, methaneObservations, hotspots, trend]);

  const methaneDataState: DataState = loading
    ? 'idle'
    : demoFlags.hotspots && demoFlags.observations && demoFlags.trend
      ? 'demo'
      : 'live';

  const latestMethaneAt =
    methaneFluxSamples.length > 0
      ? methaneFluxSamples[methaneFluxSamples.length - 1].timestamp
      : undefined;

  const dashboardDataState: DataState = loading
    ? 'idle'
    : !demoFlags.aqi || !demoFlags.weather || !demoFlags.hotspots
      ? 'live'
      : 'demo';

  const roseSamples = useMemo<RoseSample[]>(() => {
    const out: RoseSample[] = [];
    for (const obs of aqiObservations) {
      if (!Number.isFinite(obs.aqi)) continue;
      const wx = weatherObservations.find(
        (w) => w.city.toLowerCase() === obs.city.toLowerCase() || (obs.state && w.state === obs.state),
      );
      if (wx && typeof wx.wind_direction === 'number' && Number.isFinite(wx.wind_direction)) {
        out.push({ windDir: wx.wind_direction, value: obs.aqi });
      }
    }
    return out;
  }, [aqiObservations, weatherObservations]);

  const currentExposureAqi = currentReading?.aqi ?? focusAqiObs?.aqi ?? null;

  return (
    <div className="page-shell space-y-5">
      {/* Compact Page Header */}
      <header className="page-head">
        <div className="page-head-copy">
          <div className="flex items-center gap-2.5 mb-1">
            <DataStateBadge
              state={dashboardDataState}
              updatedAt={liveLastUpdated ? Date.parse(liveLastUpdated) : latestMethaneAt}
            />
          </div>
          <h1 className="page-title text-2xl sm:text-[28px] font-medium text-[var(--color-text)] leading-tight">
            {COPY.dashboard.title}
          </h1>
          <p className="page-head-sub font-body">
            {focusHotspot ? focusHotspot.name : 'National network'}
            {hasLiveOpenMeteo && liveLastUpdated ? ` · Open-Meteo ${timeAgo(liveLastUpdated)}` : ''}
            {' · '}
            {COPY.dashboard.sub}
          </p>
        </div>

        <div className="page-head-actions">
          <SegmentedControl<TimeRange>
            size="sm"
            ariaLabel="Observation window"
            value={activeRange}
            onChange={setActiveRange}
            options={[
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
            ]}
          />
          <SegmentedControl<HeroFocus>
            size="sm"
            ariaLabel="Focus station mode"
            value={heroFocus}
            onChange={setHeroFocus}
            options={[
              { value: 'peak', label: 'Peak' },
              { value: 'latest', label: 'Latest' },
            ]}
          />
          <Link to="/map" className="btn-primary !px-3.5 !py-1.5 !text-xs">
            <span>Map</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Mission Telemetry Rail */}
      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 18 }}>
        <DataFieldBackdrop density={0.8} />
        <PlumeRibbon intensity={0.55} />
        <MissionTelemetryRail
          metrics={[
            { label: 'AQI', value: currentReading ? Math.round(currentReading.aqi) : '-' },
            {
              label: 'CH₄',
              value: currentReading?.methanePpb ? Math.round(currentReading.methanePpb) : '-',
              suffix: currentReading?.methanePpb ? ' ppb' : '',
            },
            {
              label: 'Wind',
              value: currentMet?.windSpeed ? Math.round(currentMet.windSpeed) : '-',
              suffix: currentMet?.windSpeed ? ' km/h' : '',
            },
            { label: 'Alerts', value: intelAlerts.length },
          ]}
        />
      </div>

      {isMobile ? (
        <section className="intel-stack" aria-label="AirSense intelligence">
          <SegmentedScroller<IntelligenceView>
            ariaLabel="Intelligence view"
            active={activeView}
            onChange={setActiveView}
            items={[
              { id: 'methane', label: 'Methane' },
              { id: 'sources', label: 'Sources' },
              { id: 'forecast', label: '7-day risk' },
              { id: 'rose', label: 'Wind rose' },
              { id: 'exposure', label: 'Exposure' },
              { id: 'alerts', label: 'Alerts', badge: intelAlerts.length },
            ]}
          />

          {activeView === 'methane' && (
            <MethaneFluxModule
              samples={methaneFluxSamples}
              met={metForecast}
              stationName={focusCityName}
              dataState={methaneDataState}
              updatedAt={latestMethaneAt}
            />
          )}

          {activeView === 'sources' && <SourceApportionmentPanel data={source} />}

          {activeView === 'forecast' && (
            <div className="intel-stack">
              <RiskForecastStrip data={forecast} />
              <SignalRadar
                intensity={(currentReading?.aqi ?? 100) / 500}
                alertCount={intelAlerts.length}
              />
            </div>
          )}

          {activeView === 'rose' && <PollutionRose samples={roseSamples} metric="AQI" />}

          {activeView === 'exposure' &&
            (currentExposureAqi !== null ? (
              <ExposureEstimator aqi={Math.round(currentExposureAqi)} />
            ) : (
              <AlertConsole alerts={[]} />
            ))}

          {activeView === 'alerts' && (
            <AlertConsole
              alerts={intelAlerts}
              onAcknowledge={(id) =>
                setAckedIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
              }
            />
          )}
        </section>
      ) : (
        <section className="auto-grid" aria-label="AirSense intelligence">
          <div className="span-full">
            <MethaneFluxModule
              samples={methaneFluxSamples}
              met={metForecast}
              stationName={focusCityName}
              dataState={methaneDataState}
              updatedAt={latestMethaneAt}
            />
          </div>

          <div className="span-full auto-grid">
            <SourceApportionmentPanel data={source} />
            <RiskForecastStrip data={forecast} />
          </div>

          <div className="span-full auto-grid">
            <SignalRadar
              intensity={(currentReading?.aqi ?? 100) / 500}
              alertCount={intelAlerts.length}
            />
            <PollutionRose samples={roseSamples} metric="AQI" />
          </div>

          {currentExposureAqi !== null && (
            <div className="span-full">
              <ExposureEstimator aqi={Math.round(currentExposureAqi)} />
            </div>
          )}

          <div className="span-full">
            <AlertConsole
              alerts={intelAlerts}
              onAcknowledge={(id) =>
                setAckedIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
              }
            />
          </div>
        </section>
      )}

      {/* Compact Recent Events List / Table */}
      <section aria-labelledby="alerts-heading" className="surface rounded-lg overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--color-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2
              id="alerts-heading"
              className="text-base sm:text-lg font-medium text-[var(--color-text)]"
            >
              Recent Events
            </h2>
            <Link to="/alerts" className="text-xs font-medium text-[var(--color-primary-text)] hover:underline">
              All alerts →
            </Link>
          </div>

          <SegmentedControl<AlertFilter>
            size="sm"
            ariaLabel="Filter alert priority"
            value={filterPriority}
            onChange={setFilterPriority}
            options={[
              { value: 'all', label: 'All' },
              { value: 'critical', label: 'Critical' },
              { value: 'warning', label: 'Warning' },
              { value: 'nominal', label: 'Nominal' },
            ]}
          />
        </div>

        {/* Mobile List (< md) */}
        <ul className="divide-rule md:hidden">
          {filteredLogs.map((log) => (
            <li key={log.id}>
              <button
                type="button"
                onClick={() => navigate('/alerts')}
                className="w-full text-left px-4 py-3 hover:bg-[var(--color-surface-2)] transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--color-text)] truncate">
                    {log.location_name}
                  </span>
                  <SeverityBadge severity={log.severity} />
                </div>
                <p className="font-sans text-[13px] leading-snug text-secondary">{log.reason}</p>
                <p className="font-mono text-[11px] text-muted">{timeAgo(log.triggered_at)}</p>
              </button>
            </li>
          ))}
          {filteredLogs.length === 0 && (
            <li className="py-6 text-center text-xs text-muted">No alert records available</li>
          )}
        </ul>

        {/* Desktop Table (md+) */}
        <div className="hidden md:block overflow-x-auto scrollbar-thin">
          <table className="table-data w-full">
            <thead>
              <tr>
                <th className="!pl-5 w-[96px]">Time</th>
                <th className="w-[190px]">Station</th>
                <th>Reading</th>
                <th className="!pr-5 w-[108px] text-right">Severity</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => navigate('/alerts')}
                  className="row-click hover:bg-[var(--color-surface-2)] transition-colors"
                >
                  <td className="!pl-5 font-mono text-xs text-muted whitespace-nowrap">
                    {timeAgo(log.triggered_at)}
                  </td>
                  <td>
                    <span className="font-semibold text-[var(--color-text)]">{log.location_name}</span>
                    <span className="block text-xs text-muted">{log.state ?? 'Station'}</span>
                  </td>
                  <td className="font-sans text-[13.5px] leading-snug text-secondary">
                    {log.reason}
                  </td>
                  <td className="!pr-5 text-right whitespace-nowrap">
                    <SeverityBadge severity={log.severity} />
                  </td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-muted text-xs">
                    No alert records available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
