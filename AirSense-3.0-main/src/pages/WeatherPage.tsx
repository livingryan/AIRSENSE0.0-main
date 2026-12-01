import { useEffect, useMemo, useState } from 'react';
import { Navigation, Droplets, Wind, Compass, Gauge, CloudRain, CloudSun, Search } from 'lucide-react';
import {
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ScatterChart,
  Scatter,
} from 'recharts';
import { weatherService } from '@/services/weatherService';
import { aqiService } from '@/services/aqiService';
import type { WeatherObservation } from '@/types';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { Panel } from '@/components/ui/Panel';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { NumberTicker } from '@/components/ui/NumberTicker';
import { EmptyState } from '@/components/ui/EmptyState';
import { FavoriteStar } from '@/components/ui/FavoriteStar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { pearson, describeCorrelation } from '@/lib/stats';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useChartTheme } from '@/components/ui/chartTheme';

type CorrVar = 'temperature' | 'humidity' | 'wind';

const CORR_VARS: { value: CorrVar; label: string; unit: string; colorKey: 'orange' | 'secondary' | 'primary' }[] = [
  { value: 'temperature', label: 'Temperature', unit: '°C', colorKey: 'orange' },
  { value: 'humidity', label: 'Humidity', unit: '%', colorKey: 'secondary' },
  { value: 'wind', label: 'Wind speed', unit: 'km/h', colorKey: 'primary' },
];


export function WeatherPage() {
  usePageTitle('Weather');
  const chartTheme = useChartTheme();
  const [weatherData, setWeatherData] = useState<WeatherObservation[]>([]);
  const [isDemo, setIsDemo] = useState(false);
  const [aqiByCity, setAqiByCity] = useState<Record<string, number>>({});
  const [selectedCity, setSelectedCity] = useState<WeatherObservation | null>(null);
  const [trend, setTrend] = useState<{ time: string; temperature: number; humidity: number; windSpeed: number }[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [corrVar, setCorrVar] = useState<CorrVar>('temperature');

  useEffect(() => {
    async function load() {
      const [res, aqiRes] = await Promise.all([
        weatherService.getWeatherObservations(),
        aqiService.getAqiObservations(),
      ]);
      setWeatherData(res.data);
      setIsDemo(res.isDemo);
      setSelectedCity(res.data[0] ?? null);
      const aqiMap: Record<string, number> = {};
      aqiRes.data.forEach((a) => {
        aqiMap[a.city.toLowerCase()] = a.aqi;
      });
      setAqiByCity(aqiMap);
      setLoading(false);
      if (res.data.length > 0) {
        const t = await weatherService.getWeatherTrend(res.data[0].city, 24, res.data[0].temperature ?? 28);
        setTrend(t.data);
      }
    }
    load();
  }, []);

  const handleSelect = async (city: string) => {
    const obs = weatherData.find((w) => w.city === city) ?? null;
    setSelectedCity(obs);
    if (obs) {
      const t = await weatherService.getWeatherTrend(obs.city, 24, obs.temperature ?? 28);
      setTrend(t.data);
    }
  };

  // ── Weather ↔ AQI correlation across paired city observations ──
  const paired = useMemo(
    () =>
      weatherData
        .filter((w) => aqiByCity[w.city.toLowerCase()] !== undefined)
        .map((w) => ({
          city: w.city,
          aqi: aqiByCity[w.city.toLowerCase()],
          temperature: w.temperature ?? 0,
          humidity: w.humidity ?? 0,
          wind: w.wind_speed ?? 0,
        })),
    [weatherData, aqiByCity],
  );

  const correlations = useMemo(
    () =>
      CORR_VARS.map((v) => ({
        ...v,
        r: pearson(
          paired.map((p) => (v.value === 'wind' ? p.wind : v.value === 'humidity' ? p.humidity : p.temperature)),
          paired.map((p) => p.aqi),
        ),
      })),
    [paired],
  );

  if (loading) return <LoadingSpinner label="Loading weather data…" />;

  const filtered = weatherData.filter((w) => w.city.toLowerCase().includes(search.toLowerCase()));
  const trendData = trend.map((t) => ({
    ...t,
    time: new Date(t.time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  }));

  const activeCorr = correlations.find((c) => c.value === corrVar) ?? correlations[0];
  const scatterData = paired.map((p) => ({
    x: corrVar === 'wind' ? p.wind : corrVar === 'humidity' ? p.humidity : p.temperature,
    y: p.aqi,
    city: p.city,
  }));

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Weather"
        description="Atmospheric conditions across the monitoring network"
        meta={<MetaLine>{weatherData.length} ground stations</MetaLine>}
        actions={<DemoBadge show={isDemo} />}
      />

      {/* Mobile swipeable station selector (< lg) */}
      {filtered.length > 0 && (
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
          {filtered.slice(0, 16).map((w) => {
            const active = selectedCity?.id === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => handleSelect(w.city)}
                className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors ${
                  active
                    ? 'border-[var(--color-primary-bg)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-semibold'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-secondary'
                }`}
              >
                <span>{w.city}</span>
                <span className="font-mono text-[11px] opacity-80">
                  {w.temperature != null ? `${w.temperature}°` : '—'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Station list — left sidebar on laptop (order-1), compact directory below details on mobile (order-2) */}
        <Panel flush className="order-2 lg:order-1 self-start">
          <div className="px-5 pb-2 pt-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted pointer-events-none" aria-hidden="true" />
              <label htmlFor="weather-station-search" className="sr-only">Filter stations</label>
              <input
                id="weather-station-search"
                name="weather-station-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter stations…"
                className="input-field !py-[6px] !pl-8 text-[13px]"
              />
            </div>
          </div>
          <ul className="max-h-[280px] lg:max-h-[440px] overflow-y-auto scrollbar-thin py-1">
            {filtered.map((w) => {
              const isActive = selectedCity?.id === w.id;
              return (
                <li key={w.id}>
                  <button
                    onClick={() => handleSelect(w.city)}
                    className={`w-full flex items-center justify-between px-5 py-2.5 text-left transition-colors ${
                      isActive ? 'bg-[var(--color-primary-soft)]' : 'hover:bg-[var(--color-surface-2)]'
                    }`}
                  >
                    <span className="min-w-0">
                      <p className={`text-[13px] font-medium truncate ${isActive ? 'text-[var(--color-primary-text)]' : ''}`}>{w.city}</p>
                      <p className="text-[11px] text-muted">{w.state}</p>
                    </span>
                    <span className="metric-value text-[15px] ml-3">
                      {w.temperature != null ? `${w.temperature}°` : '—'}
                    </span>
                  </button>
                </li>
              );
            })}
            {filtered.length === 0 && (
              <li className="px-5 py-8 text-center text-sm text-muted">
                {search ? `No stations match “${search}”` : 'No verified observations available'}
              </li>
            )}
          </ul>
        </Panel>

        {/* Detail — first on mobile (order-1), right column on laptop (order-2) */}
        <div className="order-1 lg:order-2 lg:col-span-2 space-y-4">
          {selectedCity ? (
            <>
              <SpotlightCard className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] shadow-panel animate-fade-up">
                <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--color-surface-2)] border border-[var(--color-border)] text-xs font-semibold mb-2 text-[var(--color-text-secondary)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary-bg)]" aria-hidden="true" />
                      Regional Observation
                    </div>
                    <h2 className="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
                      {selectedCity.city}
                      <FavoriteStar
                        name={selectedCity.city}
                        state={selectedCity.state}
                        latitude={selectedCity.latitude}
                        longitude={selectedCity.longitude}
                      />
                    </h2>
                    <p className="text-[13px] text-secondary mt-0.5">{selectedCity.state} • Regional observation</p>
                  </div>

                  {/* Temperature + Animated Directional Wind Vector Compass */}
                  <div className="flex items-center gap-5">
                    <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                      <svg
                        width="44"
                        height="44"
                        viewBox="0 0 44 44"
                        aria-label={`Wind direction ${selectedCity.wind_direction ?? 0} degrees`}
                        className="flex-shrink-0"
                      >
                        <circle cx="22" cy="22" r="19" fill="none" stroke="var(--color-border-strong)" strokeWidth="1.2" />
                        <text x="22" y="8" textAnchor="middle" fontSize="6" fill="var(--color-text-muted)" fontFamily="var(--font-mono)">N</text>
                        <text x="38" y="24" textAnchor="middle" fontSize="6" fill="var(--color-text-muted)" fontFamily="var(--font-mono)">E</text>
                        <text x="22" y="40" textAnchor="middle" fontSize="6" fill="var(--color-text-muted)" fontFamily="var(--font-mono)">S</text>
                        <text x="6" y="24" textAnchor="middle" fontSize="6" fill="var(--color-text-muted)" fontFamily="var(--font-mono)">W</text>
                        <g
                          style={{
                            transformOrigin: '22px 22px',
                            transform: `rotate(${selectedCity.wind_direction ?? 0}deg)`,
                            transition: 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        >
                          <polygon points="22,9 25,22 22,19 19,22" fill="var(--color-primary-text)" />
                          <circle cx="22" cy="22" r="2.2" fill="var(--color-text)" />
                        </g>
                      </svg>
                      <div>
                        <p className="kicker !text-[9px]">WIND VECTOR</p>
                        <p className="font-mono text-xs font-semibold text-[var(--color-text)] tnum">
                          {selectedCity.wind_speed != null ? `${selectedCity.wind_speed} km/h` : '—'}
                        </p>
                        <p className="font-mono text-[10px] text-muted tnum">
                          {selectedCity.wind_direction != null ? `${selectedCity.wind_direction}°` : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="metric-value text-[44px] font-bold leading-none text-[var(--color-moderate-text)]">
                        {selectedCity.temperature != null ? (
                          <>
                            <NumberTicker value={selectedCity.temperature} decimals={1} />°C
                          </>
                        ) : (
                          '—'
                        )}
                      </p>
                      <p className="text-xs text-muted mt-1 font-medium">
                        Feels like {selectedCity.temperature != null ? `${Math.round(selectedCity.temperature - 1)}°C` : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Weather condition cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 border-t border-[var(--color-border)]/70 pt-5">
                  {[
                    { label: 'Humidity', value: selectedCity.humidity != null ? `${selectedCity.humidity}%` : '—', icon: Droplets, color: 'text-[var(--color-primary-text)]', bg: 'bg-[var(--color-primary-soft)]' },
                    { label: 'Wind', value: selectedCity.wind_speed != null ? `${selectedCity.wind_speed}` : '—', unit: selectedCity.wind_speed != null ? 'km/h' : undefined, icon: Wind, color: 'text-[var(--color-primary-text)]', bg: 'bg-[var(--color-primary-soft)]' },
                    { label: 'Direction', value: selectedCity.wind_direction != null ? `${selectedCity.wind_direction}°` : '—', icon: Compass, color: 'text-[var(--color-prediction-text)]', bg: 'bg-[var(--color-prediction)]/10' },
                    { label: 'Pressure', value: selectedCity.pressure != null ? `${selectedCity.pressure}` : '—', unit: selectedCity.pressure != null ? 'hPa' : undefined, icon: Gauge, color: 'text-[var(--color-primary-text)]', bg: 'bg-[var(--color-primary-soft)]' },
                    { label: 'Rainfall', value: selectedCity.rainfall != null ? `${selectedCity.rainfall}` : '—', unit: selectedCity.rainfall != null ? 'mm' : undefined, icon: CloudRain, color: 'text-[var(--color-primary-text)]', bg: 'bg-[var(--color-primary-soft)]' },
                    { label: 'Cloud', value: selectedCity.cloud_coverage != null ? `${selectedCity.cloud_coverage}%` : '—', icon: CloudSun, color: 'text-[var(--color-moderate-text)]', bg: 'bg-[var(--color-moderate)]/10' },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <div
                        key={s.label}
                        className="group p-3 rounded-xl bg-[var(--color-surface-2)]/60 border border-[var(--color-border)]/60 hover:bg-[var(--color-surface)] hover:shadow-sm hover:-translate-y-0.5 transition-all duration-200"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="kicker !text-[10px] text-muted group-hover:text-[var(--color-text)] transition-colors">{s.label}</span>
                          <div className={`p-1 rounded-md ${s.bg} ${s.color}`}>
                            <Icon className="w-3 h-3" />
                          </div>
                        </div>
                        <p className="metric-value text-[16px] font-bold leading-none">
                          {s.value}
                          {s.unit && <span className="text-[10px] text-muted font-normal ml-0.5">{s.unit}</span>}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </SpotlightCard>

              <Panel title="24-hour trend" description="Temperature and humidity" className="animate-fade-up">
                <ResponsiveContainer width="100%" height={190}>
                  <LineChart data={trendData} margin={{ top: 4, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={chartTheme.gridStroke} vertical={false} />
                    <XAxis dataKey="time" tick={chartTheme.tick} axisLine={chartTheme.axisLine} tickLine={false} interval={4} dy={4} />
                    <YAxis tick={chartTheme.tick} axisLine={false} tickLine={false} width={40} />
                    <Tooltip
                      contentStyle={chartTheme.tooltipContentStyle}
                      itemStyle={chartTheme.tooltipItemStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                      cursor={{ stroke: 'var(--color-border-strong)' }}
                    />
                    <Line type="monotone" dataKey="temperature" stroke={chartTheme.colors.orange} strokeWidth={1.75} dot={false} name="Temp (°C)" activeDot={{ r: 3, strokeWidth: 0 }} />
                    <Line type="monotone" dataKey="humidity" stroke={chartTheme.colors.secondary} strokeWidth={1.5} dot={false} name="Humidity (%)" activeDot={{ r: 3, strokeWidth: 0 }} />
                  </LineChart>
                </ResponsiveContainer>
              </Panel>

              {/* Weather ↔ AQI correlation */}
              {paired.length >= 5 && activeCorr && (
                <Panel
                  title="Environment correlation"
                  description={`AQI vs weather across ${paired.length} paired city observations`}
                  className="animate-fade-up"
                >
                  <SegmentedControl<CorrVar>
                    size="sm"
                    ariaLabel="Correlation variable"
                    value={corrVar}
                    onChange={setCorrVar}
                    options={CORR_VARS.map((v) => ({ value: v.value, label: v.label }))}
                    className="mb-4"
                  />

                  <div className="grid sm:grid-cols-[1fr_180px] gap-5 items-start">
                    <ResponsiveContainer width="100%" height={190}>
                      <ScatterChart margin={{ top: 6, right: 10, bottom: 2, left: -18 }}>
                        <CartesianGrid stroke={chartTheme.gridStroke} />
                        <XAxis
                          type="number"
                          dataKey="x"
                          name={activeCorr.label}
                          tick={chartTheme.tick}
                          axisLine={chartTheme.axisLine}
                          tickLine={false}
                          domain={['dataMin - 2', 'dataMax + 2']}
                        />
                        <YAxis type="number" dataKey="y" name="AQI" tick={chartTheme.tick} axisLine={false} tickLine={false} width={40} />
                        <Tooltip
                          contentStyle={chartTheme.tooltipContentStyle}
                          cursor={{ strokeDasharray: '3 3', stroke: 'var(--color-border-strong)' }}
                          content={({ payload }) => {
                            if (!payload || payload.length === 0) return null;
                            const point = payload[0].payload as { x: number; y: number; city: string };
                            return (
                              <div style={chartTheme.tooltipContentStyle}>
                                <p style={chartTheme.tooltipLabelStyle}>{point.city}</p>
                                <p>
                                  AQI <span className="tnum font-medium">{point.y}</span> · {activeCorr.label}{' '}
                                  <span className="tnum font-medium">
                                    {point.x}
                                    {activeCorr.unit}
                                  </span>
                                </p>
                              </div>
                            );
                          }}
                        />
                        <Scatter
                          data={scatterData}
                          fill={chartTheme.colors[activeCorr.colorKey]}
                          fillOpacity={0.55}
                          stroke={chartTheme.colors[activeCorr.colorKey]}
                          strokeOpacity={0.8}
                        />
                      </ScatterChart>
                    </ResponsiveContainer>

                    {/* Coefficients */}
                    <ul className="space-y-3">
                      {correlations.map((c) => (
                        <li key={c.value}>
                          <button
                            onClick={() => setCorrVar(c.value)}
                            className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                              c.value === corrVar
                                ? 'border-[var(--color-primary-text)]/40 bg-[var(--color-primary-soft)]'
                                : 'border-transparent hover:bg-[var(--color-surface-2)]'
                            }`}
                          >
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="text-xs text-secondary">{c.label}</span>
                              <span className="metric-value text-[14px] tnum">r = {c.r.toFixed(2)}</span>
                            </span>
                            <span className="block text-[10.5px] text-muted mt-0.5">{describeCorrelation(c.r)}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="text-[11px] text-muted mt-3 pt-3 border-t border-[var(--color-border)] leading-relaxed">
                    Pearson correlation computed from the current network snapshot — a statistical association, not a
                    causal relationship.
                  </p>
                </Panel>
              )}

              <Panel title="Wind & plume movement" className="animate-fade-up">
                <div className="flex items-center gap-6">
                  <div className="flex-shrink-0 text-center">
                    <div className="w-20 h-20 rounded-full border border-dashed border-[var(--color-border-strong)] grid place-items-center relative">
                      <div className="absolute inset-0 grid place-items-center" style={{ transform: `rotate(${selectedCity.wind_direction}deg)` }}>
                        <Navigation className="w-7 h-7 text-accent-500" strokeWidth={1.5} />
                      </div>
                    </div>
                    <p className="mono-label uppercase text-muted mt-2">{selectedCity.wind_direction}°</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-secondary leading-relaxed max-w-md">
                      Wind is blowing from {selectedCity.wind_direction}° at {selectedCity.wind_speed} km/h.
                      Model-based plume visualization indicates potential methane movement in this direction.
                    </p>
                    <p className="text-[11px] text-muted mt-2.5 flex items-center gap-1.5">
                      <span className="status-dot bg-warning-500" />
                      Wind-driven plume estimate.
                    </p>
                  </div>
                </div>
              </Panel>
            </>
          ) : (
            <Panel className="animate-fade-up">
              <EmptyState
                title="No verified observations available"
                description="Weather data will appear when monitoring stations report."
              />
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
