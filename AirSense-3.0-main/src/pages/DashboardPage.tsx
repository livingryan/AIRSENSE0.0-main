import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  ComposedChart,
  Area,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { usePageTitle } from '@/hooks/usePageTitle';
import { methaneService, type MethaneTrendPoint } from '@/services/methaneService';
import { alertService } from '@/services/alertService';
import { aqiService } from '@/services/aqiService';
import { weatherService } from '@/services/weatherService';
import { fetchNasaFirmsHotspots } from '@/services/nasaFirms';
import type { Hotspot, EnvironmentalAlert, AqiObservation, WeatherObservation } from '@/types';
import { timeAgo } from '@/lib/format';
import { NumberTicker } from '@/components/ui/NumberTicker';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SeverityBadge } from '@/components/ui/Badges';
import { useChartTheme } from '@/components/ui/chartTheme';

type TimeRange = '24h' | '7d' | '30d';
type AlertFilter = 'all' | 'critical' | 'warning' | 'nominal';
type HeroFocus = 'peak' | 'latest';

export function DashboardPage() {
  usePageTitle('Dashboard');
  const navigate = useNavigate();
  const chartTheme = useChartTheme();
  const [activeRange, setActiveRange] = useState<TimeRange>('24h');
  const [filterPriority, setFilterPriority] = useState<AlertFilter>('all');
  const [heroFocus, setHeroFocus] = useState<HeroFocus>('peak');
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [alerts, setAlerts] = useState<EnvironmentalAlert[]>([]);
  const [aqiObservations, setAqiObservations] = useState<AqiObservation[]>([]);
  const [weatherObservations, setWeatherObservations] = useState<WeatherObservation[]>([]);
  const [trend, setTrend] = useState<MethaneTrendPoint[]>([]);
  const [firmsFireCount, setFirmsFireCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [demoFlags, setDemoFlags] = useState({
    hotspots: false,
    alerts: false,
    trend: false,
    aqi: false,
    weather: false,
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [hsRes, alRes, aqiRes, wxRes, firmsRes] = await Promise.all([
          methaneService.getHotspots(),
          alertService.getAlerts(),
          aqiService.getAqiObservations(),
          weatherService.getWeatherObservations(),
          fetchNasaFirmsHotspots(),
        ]);
        setHotspots(hsRes.data);
        setAlerts(alRes.data);
        setAqiObservations(aqiRes.data);
        setWeatherObservations(wxRes.data);
        setFirmsFireCount(firmsRes.hotspots.length);
        setDemoFlags((prev) => ({
          ...prev,
          hotspots: hsRes.isDemo,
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

  const latestHotspotPpm = useMemo(() => {
    if (!latestHotspot) return null;
    return latestHotspot.methane_index > 100
      ? latestHotspot.methane_index / 1000
      : latestHotspot.methane_index;
  }, [latestHotspot]);

  const peakMethanePpm = useMemo(() => {
    if (peakMethane === null) return null;
    return peakMethane > 100 ? peakMethane / 1000 : peakMethane;
  }, [peakMethane]);

  const monitoredStatesCount = useMemo(() => {
    if (hotspots.length === 0) return null;
    return new Set(hotspots.map((h) => h.state).filter(Boolean)).size;
  }, [hotspots]);

  const highRiskCount = useMemo(
    () => hotspots.filter((h) => h.risk_level === 'high' || h.risk_level === 'critical').length,
    [hotspots],
  );

  const chartData = useMemo(() => {
    return trend.map((t) => ({
      time: t.date,
      ppm: t.value > 100 ? t.value / 1000 : t.value,
      baseline: 1.88,
    }));
  }, [trend]);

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
  const focusHotspotPpm = heroFocus === 'peak' ? peakMethanePpm ?? latestHotspotPpm : latestHotspotPpm ?? peakMethanePpm;

  const isElevatedRisk =
    focusHotspot !== null &&
    focusHotspot.risk_level !== 'low' &&
    focusHotspot.risk_level !== 'moderate';

  const latestTrendPpm = chartData.length > 0 ? chartData[chartData.length - 1].ppm : null;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      {/* Compact Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-1">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-medium text-[var(--color-text)] leading-tight">
            Overview
          </h1>
          <p className="text-xs text-muted mt-0.5 font-body">
            {focusHotspot ? focusHotspot.name : 'National network'}
            {hasLiveOpenMeteo && liveLastUpdated ? ` · Open-Meteo ${timeAgo(liveLastUpdated)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
      </div>

      {/* Single Divided 4-Cell Telemetry Strip */}
      <section
        aria-label="Key telemetry summary"
        className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--color-border)] rounded-lg overflow-hidden border border-[var(--color-border)]"
      >
        <div className="bg-[var(--color-surface)] p-4 sm:p-5">
          <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
            {heroFocus === 'peak' ? 'Peak CH₄' : 'Latest CH₄'}
          </span>
          <div className="flex items-baseline gap-1.5 mt-1.5">
            {loading ? (
              <div className="skeleton h-8 w-24 rounded" />
            ) : (
              <>
                <span
                  className={`metric-value text-2xl sm:text-[28px] leading-none ${
                    isElevatedRisk ? 'text-[var(--color-primary-text)]' : 'text-[var(--color-text)]'
                  }`}
                >
                  <NumberTicker value={focusHotspotPpm} decimals={2} />
                </span>
                <span className="text-xs font-mono text-muted">ppm</span>
              </>
            )}
          </div>
          <p className="text-xs text-muted mt-1.5 truncate">
            {focusHotspot
              ? `${focusHotspot.risk_level} · ${focusHotspot.confidence_score}% conf`
              : 'Unavailable'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] p-4 sm:p-5">
          <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
            Sites
          </span>
          <div className="flex items-baseline gap-1.5 mt-1.5">
            <span className="metric-value text-2xl sm:text-[28px] leading-none text-[var(--color-text)]">
              <NumberTicker value={hotspots.length > 0 ? hotspots.length : null} />
            </span>
            <span className="text-xs font-mono text-muted">active</span>
          </div>
          <p className="text-xs text-muted mt-1.5">
            {highRiskCount} elevated{firmsFireCount > 0 ? ` · ${firmsFireCount} FIRMS` : ''}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] p-4 sm:p-5">
          <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
            Coverage
          </span>
          <div className="flex items-baseline gap-1.5 mt-1.5">
            <span className="metric-value text-2xl sm:text-[28px] leading-none text-[var(--color-text)]">
              <NumberTicker value={monitoredStatesCount} />
            </span>
            <span className="text-xs font-mono text-muted">states</span>
          </div>
          <p className="text-xs text-muted mt-1.5">
            {demoFlags.hotspots ? 'Reference catalog' : 'Verified network'}
          </p>
        </div>

        <div className="bg-[var(--color-surface)] p-4 sm:p-5">
          <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
            Baseline ({activeRange})
          </span>
          <div className="flex items-baseline gap-1.5 mt-1.5">
            <span className="metric-value text-2xl sm:text-[28px] leading-none text-[var(--color-text)]">
              {latestTrendPpm !== null ? latestTrendPpm.toFixed(2) : '—'}
            </span>
            <span className="text-xs font-mono text-muted">ppm</span>
          </div>
          <p className="text-xs text-muted mt-1.5">Threshold 1.88 ppm</p>
        </div>
      </section>

      {/* Clean Trend Chart */}
      <section aria-labelledby="analytics-heading" className="surface rounded-lg p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2
              id="analytics-heading"
              className="text-base sm:text-lg font-medium text-[var(--color-text)]"
            >
              Methane Trend
            </h2>
            {demoFlags.trend && (
              <span className="text-[11px] font-mono text-muted">Reference</span>
            )}
          </div>

          <SegmentedControl<TimeRange>
            size="sm"
            ariaLabel="Trend window"
            value={activeRange}
            onChange={setActiveRange}
            options={[
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
              { value: '30d', label: '30d' },
            ]}
          />
        </div>

        <div className="h-52 sm:h-64 w-full">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="ch4AreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartTheme.colors.primary} stopOpacity={0.22} />
                    <stop offset="100%" stopColor={chartTheme.colors.primary} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={chartTheme.gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="time"
                  stroke={chartTheme.tick.fill}
                  tick={chartTheme.tick}
                  tickLine={false}
                  axisLine={chartTheme.axisLine}
                />
                <YAxis
                  stroke={chartTheme.tick.fill}
                  tick={chartTheme.tick}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={chartTheme.tooltipContentStyle}
                  itemStyle={chartTheme.tooltipItemStyle}
                  labelStyle={chartTheme.tooltipLabelStyle}
                  cursor={{ stroke: chartTheme.colors.border }}
                  formatter={(val) => [val != null ? `${Number(val).toFixed(2)} ppm` : '', 'CH₄']}
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  stroke={chartTheme.colors.textMuted}
                  strokeDasharray="4 4"
                  strokeWidth={1.25}
                  dot={false}
                  name="Baseline"
                />
                <Area
                  type="monotone"
                  dataKey="ppm"
                  stroke={chartTheme.colors.primary}
                  fill="url(#ch4AreaFill)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{
                    r: 4.5,
                    fill: chartTheme.colors.primary,
                    stroke: chartTheme.colors.surface,
                    strokeWidth: 2,
                  }}
                  name="Observed"
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full w-full flex items-center justify-center text-muted text-xs font-body">
              No trend data available
            </div>
          )}
        </div>
      </section>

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
