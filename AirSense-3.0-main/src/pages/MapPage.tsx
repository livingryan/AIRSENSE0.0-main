import { useEffect, useState, useMemo, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  ScaleControl,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { ResponsiveContainer, AreaChart, Area, Tooltip } from 'recharts';
import { X, Compass, Layers, Wind, RotateCcw, ArrowUpRight } from 'lucide-react';
import { methaneService } from '@/services/methaneService';
import { aqiService } from '@/services/aqiService';
import { weatherService } from '@/services/weatherService';
import { fetchNasaFirmsHotspots, type NasaFirmsHotspot } from '@/services/nasaFirms';
import type { Hotspot, AqiObservation, WeatherObservation, MapLayerConfig } from '@/types';
import { INDIA_CENTER, INDIA_BOUNDS, RISK_COLORS, getAqiCategory, SOURCE_TYPE_LABELS } from '@/data/indiaData';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { PageHeader, MetaLine } from '@/components/ui/PageHeader';
import { DemoBadge } from '@/components/ui/DemoBadge';
import { FavoriteStar } from '@/components/ui/FavoriteStar';
import { NumberTicker } from '@/components/ui/NumberTicker';
import { useChartTheme } from '@/components/ui/chartTheme';
import { MapPlumeOverlay, type PlumeNode } from '@/components/map/MapPlumeOverlay';
import { usePageTitle } from '@/hooks/usePageTitle';

const CHART_WEATHER = 'var(--color-primary-bg)';
const FIRMS_COLOR = '#D97706';

type DrawerSelection =
  | { kind: 'hotspot'; data: Hotspot }
  | { kind: 'aqi'; data: AqiObservation }
  | { kind: 'fire'; data: NasaFirmsHotspot }
  | null;

type FlySpec = { coords: [number, number]; zoom: number } | null;

const CORRIDOR_PRESETS = [
  { id: 'all', label: 'All India', coords: [INDIA_CENTER.lat, INDIA_CENTER.lng] as [number, number], zoom: 5 },
  { id: 'igp', label: 'Indo-Gangetic', coords: [28.61, 77.21] as [number, number], zoom: 7 },
  { id: 'cnb', label: 'Damodar Belt', coords: [23.79, 86.43] as [number, number], zoom: 7 },
  { id: 'wcb', label: 'Konkan Coast', coords: [19.07, 72.88] as [number, number], zoom: 7 },
] as const;

function MapCameraController({
  target,
  resetTrigger,
}: {
  target: FlySpec;
  resetTrigger: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.flyTo(target.coords, target.zoom, { duration: 0.85, easeLinearity: 0.25 });
  }, [map, target]);

  useEffect(() => {
    if (resetTrigger === 0) return;
    map.flyTo([INDIA_CENTER.lat, INDIA_CENTER.lng], 5, { duration: 0.8, easeLinearity: 0.25 });
  }, [map, resetTrigger]);

  return null;
}

export function MapPage() {
  usePageTitle('Methane map');
  const chartTheme = useChartTheme();
  const [searchParams] = useSearchParams();
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [aqiData, setAqiData] = useState<AqiObservation[]>([]);
  const [weatherData, setWeatherData] = useState<WeatherObservation[]>([]);
  const [fires, setFires] = useState<NasaFirmsHotspot[]>([]);
  const [demoFlags, setDemoFlags] = useState({ hotspots: false, aqi: false, weather: false });
  const [loading, setLoading] = useState(true);
  const [selection, setSelection] = useState<DrawerSelection>(null);
  const [flyTarget, setFlyTarget] = useState<FlySpec>(null);
  const [activeCorridor, setActiveCorridor] = useState<string>('all');
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [resetCount, setResetCount] = useState(0);
  const [plumeEnabled, setPlumeEnabled] = useState(true);
  const [stationTrend, setStationTrend] = useState<{ label: string; value: number }[]>([]);
  const [layers, setLayers] = useState<MapLayerConfig>({
    methane: true,
    aqi: true,
    weather: false,
    fires: true,
    sources: false,
    riskZones: true,
  });
  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');
  const [copiedCoords, setCopiedCoords] = useState(false);

  useEffect(() => {
    async function loadData() {
      const [hsRes, aqiRes, wxRes, firmsRes] = await Promise.all([
        methaneService.getHotspots(),
        aqiService.getAqiObservations(),
        weatherService.getWeatherObservations(),
        fetchNasaFirmsHotspots(),
      ]);
      setHotspots(
        hsRes.data.filter(
          (h) =>
            Number.isFinite(h.latitude) &&
            Number.isFinite(h.longitude) &&
            typeof h.methane_index === 'number' &&
            Number.isFinite(h.methane_index),
        ),
      );
      setAqiData(
        aqiRes.data.filter(
          (a) => Number.isFinite(a.latitude) && Number.isFinite(a.longitude) && Number.isFinite(a.aqi),
        ),
      );
      setWeatherData(
        wxRes.data.filter((w) => Number.isFinite(w.latitude) && Number.isFinite(w.longitude)),
      );
      setFires(firmsRes.hotspots.slice(0, 200));
      setDemoFlags({ hotspots: hsRes.isDemo, aqi: aqiRes.isDemo, weather: wxRes.isDemo });
      setLoading(false);
    }
    loadData();
  }, []);

  useEffect(() => {
    let active = true;
    if (!selection) {
      setStationTrend([]);
      return;
    }
    if (selection.kind === 'aqi') {
      aqiService.getAqiTrend(selection.data.city, 14).then((res) => {
        if (!active) return;
        setStationTrend(res.data.map((d) => ({ label: d.date, value: d.aqi })));
      });
    } else if (selection.kind === 'hotspot') {
      methaneService.getMethaneTrend(14, selection.data.methane_index).then((res) => {
        if (!active) return;
        setStationTrend(res.data.map((d) => ({ label: d.date, value: d.value })));
      });
    } else {
      setStationTrend([]);
    }
    return () => {
      active = false;
    };
  }, [selection]);

  const center = useMemo(() => {
    const lat = parseFloat(searchParams.get('lat') ?? '');
    const lng = parseFloat(searchParams.get('lng') ?? '');
    if (!isNaN(lat) && !isNaN(lng)) return [lat, lng] as [number, number];
    return [INDIA_CENTER.lat, INDIA_CENTER.lng] as [number, number];
  }, [searchParams]);

  const plumeNodes = useMemo<PlumeNode[]>(() => {
    const list: PlumeNode[] = [];
    if (layers.methane) {
      hotspots.slice(0, 14).forEach((h) => {
        list.push({
          latitude: h.latitude,
          longitude: h.longitude,
          intensity: Math.max(0.35, Math.min(1, (h.methane_index - 1800) / 550)),
        });
      });
    }
    if (layers.fires) {
      fires.slice(0, 12).forEach((f) => {
        list.push({
          latitude: f.latitude,
          longitude: f.longitude,
          intensity: Math.max(0.4, Math.min(1, f.frp / 50)),
        });
      });
    }
    if (layers.aqi) {
      aqiData
        .filter((a) => a.aqi >= 150)
        .slice(0, 10)
        .forEach((a) => {
          list.push({
            latitude: a.latitude,
            longitude: a.longitude,
            intensity: Math.max(0.3, Math.min(0.9, a.aqi / 350)),
          });
        });
    }
    return list;
  }, [hotspots, fires, aqiData, layers.methane, layers.fires, layers.aqi]);

  if (loading) return <LoadingSpinner label="Loading map data..." />;

  const isAnyDemo = demoFlags.hotspots || demoFlags.aqi || demoFlags.weather;
  const demoLabel =
    demoFlags.hotspots && (!demoFlags.aqi || !demoFlags.weather) ? 'CH₄ catalog' : undefined;

  const selectHotspot = (h: Hotspot) => {
    setSelection({ kind: 'hotspot', data: h });
    setFlyTarget({ coords: [h.latitude, h.longitude], zoom: 8 });
  };

  const selectAqi = (a: AqiObservation) => {
    setSelection({ kind: 'aqi', data: a });
    setFlyTarget({ coords: [a.latitude, a.longitude], zoom: 8 });
    aqiService.enrichCityObservation(a).then((enriched) => {
      setAqiData((prev) => prev.map((row) => (row.id === enriched.id ? enriched : row)));
      setSelection((prev) =>
        prev?.kind === 'aqi' && prev.data.id === enriched.id ? { kind: 'aqi', data: enriched } : prev,
      );
    });
  };

  const selectFire = (f: NasaFirmsHotspot) => {
    setSelection({ kind: 'fire', data: f });
    setFlyTarget({ coords: [f.latitude, f.longitude], zoom: 9 });
  };

  const jumpCorridor = (corridor: (typeof CORRIDOR_PRESETS)[number]) => {
    setActiveCorridor(corridor.id);
    setFlyTarget({ coords: corridor.coords, zoom: corridor.zoom });
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <PageHeader
        title="Methane & Telemetry Map"
        description="Spatial view of hotspots, air quality stations, atmospheric plumes and risk zones"
        meta={
          <MetaLine>
            {hotspots.length} sites · {aqiData.length} stations
            {fires.length > 0 ? ` · ${fires.length} fires` : ''}
          </MetaLine>
        }
        actions={<DemoBadge show={isAnyDemo} label={demoLabel} />}
      />

      {/* Mobile swipeable corridor jump bar (< lg only) */}
      <div className="flex lg:hidden items-center gap-2 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1">
        {CORRIDOR_PRESETS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => jumpCorridor(c)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              activeCorridor === c.id
                ? 'border-[var(--color-primary-bg)] bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-semibold'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-secondary'
            }`}
          >
            {c.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMobileLayersOpen((v) => !v)}
          className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] text-[var(--color-text)] ml-auto"
          aria-expanded={mobileLayersOpen}
        >
          <Layers className="w-3.5 h-3.5 text-[var(--color-primary-text)]" />
          Layers
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Layer rail — always visible on laptop (order-1); toggleable drawer below map on phone (order-2) */}
        <aside
          className={`order-2 lg:order-1 surface shadow-panel rounded-2xl p-5 space-y-5 lg:max-h-[640px] overflow-y-auto scrollbar-thin ${
            mobileLayersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div>
            <p className="kicker mb-2.5 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--color-primary-text)]" strokeWidth={1.75} />
              Layers
            </p>
            <ul className="space-y-px -mx-2">
              {([
                { key: 'methane', label: 'Methane hotspots' },
                { key: 'aqi', label: 'AQI stations' },
                { key: 'fires', label: 'Thermal fires (FIRMS)' },
                { key: 'weather', label: 'Weather' },
                { key: 'sources', label: 'Emission sources' },
                { key: 'riskZones', label: 'Risk radar rings' },
              ] as const).map((layer) => (
                <li key={layer.key}>
                  <label className="flex items-center gap-2.5 px-2 py-2.5 lg:py-[7px] rounded-md hover:bg-[var(--color-surface-2)] cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={Boolean(layers[layer.key])}
                      onChange={(e) => setLayers({ ...layers, [layer.key]: e.target.checked })}
                    />
                    <span className="text-[13px] text-secondary">{layer.label}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          <div className="hidden lg:block">
            <p className="kicker mb-2.5">Corridor Focus</p>
            <div className="grid grid-cols-2 gap-1.5">
              {CORRIDOR_PRESETS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => jumpCorridor(c)}
                  className={`py-1.5 px-2 rounded-md text-[12px] text-left border transition-colors ${
                    activeCorridor === c.id
                      ? 'border-[var(--color-primary-bg)]/60 bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-medium'
                      : 'border-[var(--color-border-strong)] text-secondary hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="kicker mb-2.5">Base map</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(['street', 'satellite'] as const).map((style) => (
                <button
                  key={style}
                  onClick={() => setMapStyle(style)}
                  className={`py-2 lg:py-1.5 rounded-md text-[13px] capitalize border transition-colors ${
                    mapStyle === style
                      ? 'border-[var(--color-primary-bg)]/60 bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] font-medium'
                      : 'border-[var(--color-border-strong)] text-secondary hover:bg-[var(--color-surface-2)]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="kicker mb-2.5">Risk scale</p>
            <ul className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
              {Object.entries(RISK_COLORS).map(([level, color]) => (
                <li key={level} className="flex items-center gap-2 text-xs text-secondary capitalize">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                  {level}
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-[var(--color-border)]">
            <p className="mono-label uppercase text-muted leading-relaxed">
              {layers.methane && `${hotspots.length} hotspots`}
              {layers.methane && layers.aqi && ' · '}
              {layers.aqi && `${aqiData.length} stations`}
              {layers.fires && fires.length > 0 && ` · ${fires.length} fires`}
              {layers.weather && weatherData.length > 0 && ' · '}
              {layers.weather && `${weatherData.length} weather`}
            </p>
          </div>
        </aside>

        {/* Map canvas — renders first above the fold on mobile */}
        <div className="order-1 lg:order-2 lg:col-span-3 surface rounded-lg !p-1.5 relative">
          <div className="h-[50dvh] min-h-[320px] sm:h-[58dvh] lg:h-[calc(100dvh-13.5rem)] lg:min-h-[460px] lg:max-h-[680px] rounded-md overflow-hidden relative bg-[var(--color-bg)]">
            {/* Floating Map HUD */}
            <div className="pointer-events-none absolute top-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2">
              <div className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[var(--color-surface)]/95 border border-[var(--color-border)]">
                <button
                  type="button"
                  onClick={() => setPlumeEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider transition-colors ${
                    plumeEnabled
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)] border border-[var(--color-primary-bg)]/30'
                      : 'text-muted hover:text-[var(--color-text)]'
                  }`}
                >
                  <Wind className="w-3 h-3" strokeWidth={1.75} />
                  Plume Field: {plumeEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelection(null);
                    setFlyTarget(null);
                    setActiveCorridor('all');
                    setResetCount((c) => c + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase tracking-wider text-muted hover:text-[var(--color-text)] hover:bg-[var(--color-surface-2)] transition-colors"
                  title="Reset camera to India"
                >
                  <RotateCcw className="w-3 h-3" strokeWidth={1.75} />
                  Reset
                </button>
              </div>

              <div className="pointer-events-auto hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--color-surface)]/95 border border-[var(--color-border)] text-[11px] font-mono text-muted">
                <Compass className="w-3.5 h-3.5 text-[var(--color-primary-text)]" strokeWidth={1.75} />
                <span>Select marker to inspect</span>
              </div>
            </div>

            <MapContainer
              center={center}
              zoom={5}
              minZoom={4}
              maxBounds={INDIA_BOUNDS}
              className="w-full h-full"
              scrollWheelZoom
            >
              <MapCameraController target={flyTarget} resetTrigger={resetCount} />
              <MapPlumeOverlay nodes={plumeNodes} enabled={plumeEnabled} />

              {mapStyle === 'street' ? (
                <TileLayer
                  className="air-street-tile"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution="&copy; OpenStreetMap"
                />
              ) : (
                <TileLayer
                  className="air-satellite-tile"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                  attribution="&copy; Esri"
                />
              )}

              <ScaleControl position="bottomleft" />

              {/* Animated concentric radar rings for severe hotspots & AQI stations */}
              {layers.riskZones &&
                hotspots
                  .filter((h) => h.risk_level === 'high' || h.risk_level === 'critical')
                  .map((h) => (
                    <CircleMarker
                      key={`radar-hs-${h.id}`}
                      center={[h.latitude, h.longitude]}
                      radius={h.risk_level === 'critical' ? 18 : 14}
                      interactive={false}
                      pathOptions={{
                        className:
                          h.risk_level === 'critical'
                            ? 'air-radar-ring air-radar-ring--critical'
                            : 'air-radar-ring',
                        color: RISK_COLORS[h.risk_level],
                        fillColor: RISK_COLORS[h.risk_level],
                        fillOpacity: 0.08,
                        weight: 1.5,
                        opacity: 0.55,
                      }}
                    />
                  ))}

              {layers.riskZones &&
                layers.aqi &&
                aqiData
                  .filter((a) => a.aqi >= 200)
                  .map((a) => {
                    const cat = getAqiCategory(a.aqi);
                    return (
                      <CircleMarker
                        key={`radar-aqi-${a.id}`}
                        center={[a.latitude, a.longitude]}
                        radius={14}
                        interactive={false}
                        pathOptions={{
                          className: 'air-radar-ring',
                          color: cat.color,
                          fillColor: cat.color,
                          fillOpacity: 0.06,
                          weight: 1.25,
                          opacity: 0.5,
                        }}
                      />
                    );
                  })}

              {/* Methane hotspots */}
              {layers.methane &&
                hotspots.map((h) => (
                  <CircleMarker
                    key={h.id}
                    center={[h.latitude, h.longitude]}
                    radius={Math.min(Math.max(4.5 + (h.methane_index - 1850) / 55, 4), 11)}
                    pathOptions={{
                      color: RISK_COLORS[h.risk_level],
                      fillColor: RISK_COLORS[h.risk_level],
                      fillOpacity: 0.85,
                      weight: selection?.kind === 'hotspot' && selection.data.id === h.id ? 3 : 1.5,
                      opacity: 0.95,
                    }}
                    eventHandlers={{ click: () => selectHotspot(h) }}
                  >
                    <Popup>
                      <div className="text-sm">
                        <p className="font-semibold">{h.name}</p>
                        <p>Methane: {h.methane_index} {h.methane_unit}</p>
                        <p>
                          Risk: <span style={{ color: RISK_COLORS[h.risk_level] }}>{h.risk_level}</span>
                        </p>
                        {h.probable_source && <p>Source: {SOURCE_TYPE_LABELS[h.probable_source]}</p>}
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}

              {/* AQI stations */}
              {layers.aqi &&
                aqiData.map((a) => {
                  const cat = getAqiCategory(a.aqi);
                  return (
                    <CircleMarker
                      key={a.id}
                      center={[a.latitude, a.longitude]}
                      radius={selection?.kind === 'aqi' && selection.data.id === a.id ? 6.5 : 4.5}
                      pathOptions={{
                        color: cat.color,
                        fillColor: cat.color,
                        fillOpacity: 0.25,
                        weight: 2,
                        opacity: 1,
                      }}
                      eventHandlers={{ click: () => selectAqi(a) }}
                    >
                      <Popup>
                        <div className="text-sm">
                          <p className="font-semibold">{a.city}</p>
                          <p>AQI: {a.aqi} ({cat.label})</p>
                          {a.dominant_pollutant && <p>Dominant: {a.dominant_pollutant.toUpperCase()}</p>}
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}

              {/* NASA FIRMS active fires */}
              {layers.fires &&
                fires.map((f, idx) => (
                  <CircleMarker
                    key={`firms-${f.acq_date}-${f.acq_time}-${idx}`}
                    center={[f.latitude, f.longitude]}
                    radius={Math.min(Math.max(4 + Math.sqrt(Math.max(0, f.frp)) * 0.75, 4), 11)}
                    pathOptions={{
                      color: FIRMS_COLOR,
                      fillColor: '#D21319',
                      fillOpacity: 0.72,
                      weight:
                        selection?.kind === 'fire' &&
                        selection.data.latitude === f.latitude &&
                        selection.data.longitude === f.longitude
                          ? 2.5
                          : 1.25,
                      opacity: 0.95,
                    }}
                    eventHandlers={{ click: () => selectFire(f) }}
                  >
                    <Popup>
                      <div className="text-sm">
                        <p className="font-semibold">Thermal anomaly (VIIRS)</p>
                        <p>FRP: {f.frp.toFixed(1)} MW</p>
                        <p>Brightness: {f.brightness.toFixed(1)} K</p>
                        <p>Date: {f.acq_date} {f.acq_time} UTC</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}

              {/* Weather stations */}
              {layers.weather &&
                weatherData.map((w) => (
                  <CircleMarker
                    key={w.id}
                    center={[w.latitude, w.longitude]}
                    radius={3.5}
                    pathOptions={{
                      color: CHART_WEATHER,
                      fillColor: CHART_WEATHER,
                      fillOpacity: 0.22,
                      weight: 1,
                      opacity: 0.7,
                    }}
                  >
                    <Popup>
                      <div className="text-sm">
                        <p className="font-semibold">{w.city}</p>
                        <p>Temp: {w.temperature != null ? `${w.temperature}°C` : 'N/A'}</p>
                        <p>Wind: {w.wind_speed != null ? `${w.wind_speed} km/h` : 'N/A'}</p>
                        <p>Humidity: {w.humidity != null ? `${w.humidity}%` : 'N/A'}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
            </MapContainer>
          </div>
        </div>
      </div>

      {/* Unified Telemetry Drawer — bottom sheet on mobile (< sm), slide-over right panel on laptop (sm+) */}
      {selection && (
        <div
          className="fixed inset-0 z-[1100] animate-overlay-in"
          style={{ background: 'var(--overlay)' }}
          onClick={() => setSelection(null)}
        >
          <aside
            className="absolute inset-x-0 bottom-0 sm:inset-y-0 sm:left-auto sm:right-0 w-full sm:max-w-md max-h-[82dvh] sm:max-h-none rounded-t-2xl sm:rounded-none border-t sm:border-t-0 sm:border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-drawer overflow-y-auto scrollbar-thin pb-[env(safe-area-inset-bottom)] animate-drawer-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <span className="w-10 h-1 rounded-full bg-[var(--color-border-strong)]" aria-hidden="true" />
            </div>
            {selection.kind === 'hotspot' ? (
              <>
                <header className="sticky top-0 bg-[var(--color-surface)] flex items-start justify-between gap-3 px-6 py-4 border-b border-[var(--color-border)]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="status-dot"
                        style={{ backgroundColor: RISK_COLORS[selection.data.risk_level] }}
                      />
                      <span className="kicker">
                        {selection.data.hotspot_code} · {selection.data.risk_level}
                      </span>
                    </div>
                    <h2 className="font-display text-[17px] font-semibold tracking-tight truncate flex items-center gap-2">
                      {selection.data.name}
                      <FavoriteStar
                        name={selection.data.name}
                        state={selection.data.state}
                        latitude={selection.data.latitude}
                        longitude={selection.data.longitude}
                      />
                    </h2>
                    <p className="text-xs text-muted mt-0.5">{selection.data.state}</p>
                  </div>
                  <button
                    onClick={() => setSelection(null)}
                    className="btn-ghost !p-1.5 -mr-1.5"
                    aria-label="Close panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </header>

                <div className="px-6 py-5 space-y-5">
                  <div className="flex items-baseline gap-2 pb-4 border-b border-[var(--color-border)]">
                    <span
                      className="metric-value text-[34px] font-bold leading-none"
                      style={{ color: RISK_COLORS[selection.data.risk_level] }}
                    >
                      <NumberTicker value={selection.data.methane_index} />
                    </span>
                    <span className="text-sm text-muted">{selection.data.methane_unit} methane</span>
                    <span className="ml-auto mono-label uppercase text-muted">
                      {selection.data.confidence_score}% conf.
                    </span>
                  </div>

                  {stationTrend.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                      <p className="kicker mb-2">14-day CH₄ trajectory</p>
                      <ResponsiveContainer width="100%" height={90}>
                        <AreaChart data={stationTrend}>
                          <Tooltip contentStyle={chartTheme.tooltipContentStyle} />
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={RISK_COLORS[selection.data.risk_level]}
                            fill={RISK_COLORS[selection.data.risk_level]}
                            fillOpacity={0.14}
                            strokeWidth={1.75}
                            dot={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <dl className="divide-rule">
                    <DetailRow
                      label="Probable source"
                      value={
                        selection.data.probable_source
                          ? SOURCE_TYPE_LABELS[selection.data.probable_source]
                          : 'Unknown'
                      }
                    />
                    <DetailRow
                      label="Detection"
                      value={selection.data.data_source === 'simulated' ? 'Reference' : 'Satellite'}
                    />
                    <DetailRow
                      label="Coordinates"
                      value={`${selection.data.latitude.toFixed(3)}, ${selection.data.longitude.toFixed(3)}`}
                      mono
                      action={
                        <button
                          onClick={() => {
                            navigator.clipboard
                              ?.writeText(`${selection.data.latitude}, ${selection.data.longitude}`)
                              .then(() => {
                                setCopiedCoords(true);
                                setTimeout(() => setCopiedCoords(false), 1600);
                              })
                              .catch(() => {});
                          }}
                          className="btn-ghost !text-[10.5px] !px-1.5 !py-0.5 ml-2 flex-shrink-0"
                          aria-label="Copy coordinates"
                        >
                          {copiedCoords ? 'Copied' : 'Copy'}
                        </button>
                      }
                    />
                    <DetailRow
                      label="Recorded"
                      value={new Date(selection.data.detection_timestamp).toLocaleString()}
                    />
                  </dl>

                  <div className="pt-2 grid grid-cols-2 gap-2">
                    <Link to="/source-analysis" className="btn-secondary !text-xs !py-2">
                      Source Attribution <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link to="/predictions" className="btn-primary !text-xs !py-2">
                      Forecast Horizon <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </>
            ) : selection.kind === 'fire' ? (
              <>
                <header className="sticky top-0 bg-[var(--color-surface)] flex items-start justify-between gap-3 px-6 py-4 border-b border-[var(--color-border)]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="status-dot"
                        style={{ backgroundColor: FIRMS_COLOR }}
                      />
                      <span className="kicker">
                        NASA FIRMS · {selection.data.confidence} confidence
                      </span>
                    </div>
                    <h2 className="font-display text-[17px] font-semibold tracking-tight truncate">
                      Thermal Fire Anomaly
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      {selection.data.satellite ?? 'VIIRS SNPP NRT'}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelection(null)}
                    className="btn-ghost !p-1.5 -mr-1.5"
                    aria-label="Close panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </header>

                <div className="px-6 py-5 space-y-5">
                  <div className="flex items-baseline gap-2 pb-4 border-b border-[var(--color-border)]">
                    <span
                      className="metric-value text-[34px] font-bold leading-none"
                      style={{ color: FIRMS_COLOR }}
                    >
                      <NumberTicker value={selection.data.frp} decimals={1} />
                    </span>
                    <span className="text-sm text-muted">MW radiative power</span>
                  </div>

                  <dl className="divide-rule">
                    <DetailRow
                      label="Brightness temp"
                      value={`${selection.data.brightness.toFixed(1)} K`}
                      mono
                    />
                    <DetailRow
                      label="Confidence"
                      value={selection.data.confidence}
                    />
                    <DetailRow
                      label="Acquisition"
                      value={`${selection.data.acq_date} ${selection.data.acq_time} UTC`}
                      mono
                    />
                    <DetailRow
                      label="Coordinates"
                      value={`${selection.data.latitude.toFixed(3)}, ${selection.data.longitude.toFixed(3)}`}
                      mono
                    />
                  </dl>

                  <div className="pt-2 grid grid-cols-2 gap-2">
                    <Link to="/source-analysis" className="btn-secondary !text-xs !py-2">
                      Source Attribution <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link to="/alerts" className="btn-primary !text-xs !py-2">
                      Alert Log <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              <>
                <header className="sticky top-0 bg-[var(--color-surface)] flex items-start justify-between gap-3 px-6 py-4 border-b border-[var(--color-border)]">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="status-dot"
                        style={{ backgroundColor: getAqiCategory(selection.data.aqi).color }}
                      />
                      <span className="kicker">
                        AQI STATION · {getAqiCategory(selection.data.aqi).label}
                      </span>
                    </div>
                    <h2 className="font-display text-[17px] font-semibold tracking-tight truncate flex items-center gap-2">
                      {selection.data.city}
                      <FavoriteStar
                        name={selection.data.city}
                        state={selection.data.state}
                        latitude={selection.data.latitude}
                        longitude={selection.data.longitude}
                      />
                    </h2>
                    <p className="text-xs text-muted mt-0.5">{selection.data.state}</p>
                  </div>
                  <button
                    onClick={() => setSelection(null)}
                    className="btn-ghost !p-1.5 -mr-1.5"
                    aria-label="Close panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </header>

                <div className="px-6 py-5 space-y-5">
                  <div className="flex items-baseline gap-2 pb-4 border-b border-[var(--color-border)]">
                    <span
                      className="metric-value text-[34px] font-bold leading-none"
                      style={{ color: getAqiCategory(selection.data.aqi).color }}
                    >
                      <NumberTicker value={selection.data.aqi} />
                    </span>
                    <span className="text-sm text-muted">CPCB AQI</span>
                    {selection.data.dominant_pollutant && (
                      <span className="ml-auto mono-label uppercase text-muted">
                        DOM: {selection.data.dominant_pollutant}
                      </span>
                    )}
                  </div>

                  {stationTrend.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[var(--color-surface-2)] border border-[var(--color-border)]">
                      <p className="kicker mb-2">14-day AQI trajectory</p>
                      <ResponsiveContainer width="100%" height={90}>
                        <AreaChart data={stationTrend}>
                          <Tooltip contentStyle={chartTheme.tooltipContentStyle} />
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={getAqiCategory(selection.data.aqi).color}
                            fill={getAqiCategory(selection.data.aqi).color}
                            fillOpacity={0.14}
                            strokeWidth={1.75}
                            dot={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <dl className="divide-rule">
                    <DetailRow label="PM2.5" value={selection.data.pm25 != null ? `${selection.data.pm25} µg/m³` : '—'} mono />
                    <DetailRow label="PM10" value={selection.data.pm10 != null ? `${selection.data.pm10} µg/m³` : '—'} mono />
                    <DetailRow label="NO₂" value={selection.data.no2 != null ? `${selection.data.no2} µg/m³` : '—'} mono />
                    <DetailRow label="O₃" value={selection.data.o3 != null ? `${selection.data.o3} µg/m³` : '—'} mono />
                    <DetailRow
                      label="Coordinates"
                      value={`${selection.data.latitude.toFixed(3)}, ${selection.data.longitude.toFixed(3)}`}
                      mono
                    />
                  </dl>

                  <div className="pt-2 grid grid-cols-2 gap-2">
                    <Link to="/aqi" className="btn-secondary !text-xs !py-2">
                      City Chemistry <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link to="/weather" className="btn-primary !text-xs !py-2">
                      Wind &amp; Met <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function DetailRow({ label, value, mono, action }: { label: string; value: string; mono?: boolean; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={`flex items-center text-[13px] font-medium text-right ${mono ? 'mono-label' : ''}`}>
        {value}
        {action}
      </dd>
    </div>
  );
}
