import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MapContainer,
  ScaleControl,
  TileLayer,
  useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLngBoundsExpression } from 'leaflet';
import { ArrowUpRight } from 'lucide-react';
import { methaneService } from '@/services/methaneService';
import { aqiService, type AqiTrendPoint } from '@/services/aqiService';
import { weatherService, type WeatherTrendPoint } from '@/services/weatherService';
import { fetchNasaFirmsHotspots, type NasaFirmsHotspot } from '@/services/nasaFirms';
import type { Hotspot, AqiObservation, WeatherObservation } from '@/types';
import { INDIA_CENTER, getAqiCategory, SOURCE_TYPE_LABELS } from '@/data/indiaData';
import { CITIES_BY_ID, INDIA_CITIES } from '@/data/indiaCities';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { FavoriteStar } from '@/components/ui/FavoriteStar';
import { DataStateBadge, type DataState } from '@/components/ui/DataStateBadge';
import {
  AtmosphericMapShell,
  MapCanvasLayer,
  MapCommandDock,
  MapFeelController,
  MapLegendStrip,
  StationSheet,
  type CanvasPoint,
} from '@/components/map';
import { HoloPanel, RiskForecastStrip } from '@/components/intel';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useForecast, useSourceAnalysis } from '@/hooks/useIntelligence';
import {
  findCityContext,
  sourceTypeToClass,
  toAirHistory,
  toAirReading,
  toMetForecast,
  toMetReading,
} from '@/lib/intelligenceAdapters';
import { timeAgo } from '@/lib/format';
import { COPY } from '@/config/copy';
import { usePageTitle } from '@/hooks/usePageTitle';

const INDIA_BOUNDS: LatLngBoundsExpression = [
  [5.5, 67.0],
  [37.5, 98.5],
];

type DrawerSelection =
  | { kind: 'methane'; data: Hotspot }
  | { kind: 'aqi'; data: AqiObservation }
  | { kind: 'fire'; data: NasaFirmsHotspot }
  | null;

type FlySpec = { coords: [number, number]; zoom: number } | null;

interface LayerState {
  methane: boolean;
  aqi: boolean;
  fires: boolean;
  wind: boolean;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function compassBearing(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function fireKey(f: NasaFirmsHotspot): string {
  return `${f.acq_date}_${f.acq_time}_${f.latitude.toFixed(4)}_${f.longitude.toFixed(4)}`;
}

function MapCameraController({ target }: { target: FlySpec }) {
  const map = useMap();

  useEffect(() => {
    if (!target) return;
    map.flyTo(target.coords, target.zoom, { duration: 0.85, easeLinearity: 0.25 });
  }, [map, target]);

  return null;
}

export function MapPage() {
  usePageTitle('Methane map');
  const isMobile = useIsMobile();
  const [searchParams] = useSearchParams();

  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [aqiData, setAqiData] = useState<AqiObservation[]>([]);
  const [weatherData, setWeatherData] = useState<WeatherObservation[]>([]);
  const [fires, setFires] = useState<NasaFirmsHotspot[]>([]);
  const [demoFlags, setDemoFlags] = useState({ hotspots: false, aqi: false, weather: false });
  const [loading, setLoading] = useState(true);

  const [selection, setSelection] = useState<DrawerSelection>(null);
  const [flyTarget, setFlyTarget] = useState<FlySpec>(null);
  const [layers, setLayers] = useState<LayerState>({
    methane: true,
    aqi: true,
    fires: true,
    wind: true,
  });
  const [basemap, setBasemap] = useState<'minimal' | 'street' | 'satellite'>('minimal');
  const [focusMode, setFocusMode] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const [aqiHistory, setAqiHistory] = useState<AqiTrendPoint[]>([]);
  const [wxHistory, setWxHistory] = useState<WeatherTrendPoint[]>([]);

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
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === 'f' &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement)
      ) {
        setFocusMode((value) => !value);
      }
      if (event.key === 'Escape') {
        setSelection(null);
        setFocusMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const initialCenter = useMemo<[number, number]>(() => {
    const cityId = searchParams.get('city');
    if (cityId && CITIES_BY_ID[cityId]) {
      return [CITIES_BY_ID[cityId].lat, CITIES_BY_ID[cityId].lon];
    }
    const lat = parseFloat(searchParams.get('lat') ?? '');
    const lng = parseFloat(searchParams.get('lng') ?? '');
    if (!isNaN(lat) && !isNaN(lng)) return [lat, lng];
    return [INDIA_CENTER.lat, INDIA_CENTER.lng];
  }, [searchParams]);

  useEffect(() => {
    const cityId = searchParams.get('city');
    if (!cityId || !CITIES_BY_ID[cityId]) return;
    const c = CITIES_BY_ID[cityId];
    setFlyTarget({ coords: [c.lat, c.lon], zoom: 8 });
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    if (!selection || selection.kind !== 'aqi') {
      setAqiHistory([]);
      setWxHistory([]);
      return;
    }
    Promise.all([
      aqiService.getAqiTrend(selection.data.city, 14),
      weatherService.getWeatherTrend(selection.data.city, 24),
    ]).then(([aqiRes, wxRes]) => {
      if (!active) return;
      setAqiHistory(aqiRes.data);
      setWxHistory(wxRes.data);
    });
    return () => {
      active = false;
    };
  }, [selection]);

  const canvasPoints = useMemo<CanvasPoint[]>(() => {
    const methanePoints: CanvasPoint[] = hotspots.map((h) => ({
      id: `methane:${h.id}`,
      lat: h.latitude,
      lon: h.longitude,
      value: h.methane_index,
      kind: 'methane',
      severity: Math.max(0, Math.min(1, (h.methane_index - 1900) / 900)),
    }));

    const stationPoints: CanvasPoint[] = aqiData.map((s) => ({
      id: `aqi:${s.id}`,
      lat: s.latitude,
      lon: s.longitude,
      value: s.aqi,
      kind: 'aqi',
      severity: Math.max(0, Math.min(1, s.aqi / 500)),
    }));

    const firePoints: CanvasPoint[] = fires.map((f) => {
      const confNum = Number(f.confidence);
      const sev = Number.isFinite(confNum)
        ? Math.max(0.2, Math.min(1, confNum / 100))
        : Math.max(0.25, Math.min(1, f.frp / 50));
      return {
        id: `fire:${fireKey(f)}`,
        lat: f.latitude,
        lon: f.longitude,
        value: Number.isFinite(f.frp) ? Math.round(f.frp) : 1,
        kind: 'fire',
        severity: sev,
      };
    });

    return [...methanePoints, ...stationPoints, ...firePoints];
  }, [hotspots, aqiData, fires]);

  const visibleCanvasPoints = useMemo(
    () =>
      canvasPoints.filter((point) => {
        if (point.kind === 'methane') return layers.methane;
        if (point.kind === 'aqi') return layers.aqi;
        if (point.kind === 'fire') return layers.fires;
        return false;
      }),
    [canvasPoints, layers],
  );

  const handleCanvasPick = useCallback(
    (canvasId: string) => {
      const [kind, rawId] = canvasId.split(':', 2);

      if (kind === 'methane') {
        const hotspot = hotspots.find((item) => String(item.id) === rawId);
        if (hotspot) {
          setSelection({ kind: 'methane', data: hotspot });
          setFlyTarget({ coords: [hotspot.latitude, hotspot.longitude], zoom: 8 });
        }
        return;
      }

      if (kind === 'aqi') {
        const station = aqiData.find((item) => String(item.id) === rawId);
        if (station) {
          setSelection({ kind: 'aqi', data: station });
          setFlyTarget({ coords: [station.latitude, station.longitude], zoom: 8 });
          aqiService.enrichCityObservation(station).then((enriched) => {
            setAqiData((prev) => prev.map((row) => (row.id === enriched.id ? enriched : row)));
            setSelection((prev) =>
              prev?.kind === 'aqi' && prev.data.id === enriched.id
                ? { kind: 'aqi', data: enriched }
                : prev,
            );
          });
        }
        return;
      }

      if (kind === 'fire') {
        const fire = fires.find((item) => fireKey(item) === rawId);
        if (fire) {
          setSelection({ kind: 'fire', data: fire });
          setFlyTarget({ coords: [fire.latitude, fire.longitude], zoom: 9 });
        }
      }
    },
    [hotspots, aqiData, fires],
  );

  const toggleLayer = useCallback((key: string) => {
    setLayers((prev) => {
      if (key === 'methane' || key === 'aqi' || key === 'fires' || key === 'wind') {
        return { ...prev, [key]: !prev[key] };
      }
      return prev;
    });
  }, []);

  const handleLocate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFlyTarget({ coords: [pos.coords.latitude, pos.coords.longitude], zoom: 9 });
      },
      () => undefined,
      { enableHighAccuracy: false, timeout: 6000 },
    );
  }, []);

  const handleSearch = useCallback(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }));
  }, []);

  const currentWeather = useMemo(() => {
    if (!weatherData.length) return null;
    if (!selection) return weatherData[0];
    const targetLat = selection.data.latitude;
    const targetLon = selection.data.longitude;
    let best = weatherData[0];
    let bestDist = Infinity;
    for (const w of weatherData) {
      const d = (w.latitude - targetLat) ** 2 + (w.longitude - targetLon) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = w;
      }
    }
    return best;
  }, [weatherData, selection]);

  const selectedIntelInputs = useMemo(() => {
    if (!selection || selection.kind === 'fire') {
      return { reading: null, met: null, dominantSource: undefined };
    }
    if (selection.kind === 'methane') {
      const hs = selection.data;
      const baseName = hs.name.split(' Zone')[0].trim().toLowerCase();
      const matchedAqi =
        aqiData.find(
          (a) => a.city.toLowerCase() === baseName || (hs.state && a.state === hs.state),
        ) ?? null;
      const cityCtx = findCityContext(hs.name, hs.state, hs.latitude, hs.longitude);
      return {
        reading: toAirReading(matchedAqi, hs),
        met: toMetReading(currentWeather),
        dominantSource: sourceTypeToClass(hs.probable_source) ?? cityCtx?.dominantSource,
      };
    }
    const obs = selection.data;
    const matchedHs =
      hotspots.find(
        (h) =>
          (obs.state && h.state === obs.state) ||
          h.name.toLowerCase().includes(obs.city.toLowerCase()),
      ) ?? null;
    const cityCtx = findCityContext(obs.city, obs.state, obs.latitude, obs.longitude);
    return {
      reading: toAirReading(obs, matchedHs),
      met: toMetReading(currentWeather),
      dominantSource: sourceTypeToClass(matchedHs?.probable_source) ?? cityCtx?.dominantSource,
    };
  }, [selection, aqiData, hotspots, currentWeather]);

  const selectedSource = useSourceAnalysis(
    selectedIntelInputs.reading,
    selectedIntelInputs.met,
    { dominantSource: selectedIntelInputs.dominantSource },
  );

  const selectedCityCtx = useMemo(
    () =>
      selection?.kind === 'aqi'
        ? findCityContext(
            selection.data.city,
            selection.data.state,
            selection.data.latitude,
            selection.data.longitude,
          )
        : undefined,
    [selection],
  );

  const airHistory = useMemo(() => toAirHistory(aqiHistory), [aqiHistory]);
  const metForecast = useMemo(() => toMetForecast(wxHistory), [wxHistory]);
  const stationForecast = useForecast(
    airHistory,
    metForecast,
    selectedCityCtx?.seedAqi ?? (selection?.kind === 'aqi' ? selection.data.aqi : 140),
  );

  const fireNearestCity = useMemo(() => {
    if (!selection || selection.kind !== 'fire') return null;
    let best = INDIA_CITIES[0];
    let bestKm = Infinity;
    for (const c of INDIA_CITIES) {
      const km = haversineKm(c.lat, c.lon, selection.data.latitude, selection.data.longitude);
      if (km < bestKm) {
        bestKm = km;
        best = c;
      }
    }
    const bearing = compassBearing(best.lat, best.lon, selection.data.latitude, selection.data.longitude);
    return { city: best, km: Math.round(bestKm), bearing };
  }, [selection]);

  const lastUpdatedLabel = useMemo(() => {
    const firstTs = aqiData[0]?.observed_at ?? hotspots[0]?.detection_timestamp;
    return firstTs ? timeAgo(firstTs) : 'reference';
  }, [aqiData, hotspots]);

  if (loading) return <LoadingSpinner label="Loading map data..." />;

  const sheetTitle = !selection
    ? ''
    : selection.kind === 'methane'
      ? selection.data.name
      : selection.kind === 'aqi'
        ? selection.data.city
        : 'Thermal Fire Anomaly';

  const sheetSubtitle = !selection
    ? undefined
    : selection.kind === 'methane'
      ? `${selection.data.hotspot_code} · ${selection.data.state ?? 'India'}`
      : selection.kind === 'aqi'
        ? `${selection.data.state ?? 'India'} · ${getAqiCategory(selection.data.aqi).label}`
        : `${selection.data.satellite ?? 'VIIRS NRT'} · ${selection.data.acq_date}`;

  const renderSheetDetails = () => {
    if (!selection) return null;

    if (selection.kind === 'methane') {
      const hs = selection.data;
      const cityCtx = findCityContext(hs.name, hs.state, hs.latitude, hs.longitude);
      const baselinePpb = cityCtx?.seedMethanePpb ? Math.min(1950, cityCtx.seedMethanePpb) : 1900;
      const anomalyPpb = Math.round(hs.methane_index - baselinePpb);
      const state: DataState = hs.data_source === 'simulated' ? 'demo' : 'live';

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <DataStateBadge state={state} updatedAt={Date.parse(hs.detection_timestamp)} />
            <FavoriteStar
              name={hs.name}
              state={hs.state}
              latitude={hs.latitude}
              longitude={hs.longitude}
            />
          </div>

          <div className="flex items-baseline gap-2 pb-3 border-b border-[var(--color-border)]">
            <span className="font-mono text-3xl font-semibold text-[var(--color-primary-text)]">
              {hs.methane_index}
            </span>
            <span className="text-xs font-mono text-muted">{hs.methane_unit}</span>
            <span className="ml-auto font-mono text-xs text-muted">
              {anomalyPpb >= 0 ? `+${anomalyPpb}` : anomalyPpb} ppb vs bg
            </span>
          </div>

          <dl className="divide-rule">
            <DetailRow
              label="Probable source"
              value={hs.probable_source ? SOURCE_TYPE_LABELS[hs.probable_source] : 'Unknown'}
            />
            <DetailRow
              label="Timestamp"
              value={new Date(hs.detection_timestamp).toLocaleString()}
            />
            <DetailRow
              label="Coordinates"
              value={`${hs.latitude.toFixed(3)}, ${hs.longitude.toFixed(3)}`}
              mono
              action={
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(`${hs.latitude}, ${hs.longitude}`)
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
            {currentWeather && (
              <DetailRow
                label="Wind"
                value={`${Math.round(currentWeather.wind_speed ?? 0)} km/h · ${Math.round(currentWeather.wind_direction ?? 0)}°`}
                mono
              />
            )}
          </dl>

          {selectedSource && (
            <HoloPanel label="Probable source signature" status="live">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-sm font-semibold">
                  {COPY.sourceLabels[selectedSource.dominant.source]}
                </span>
                <span className="font-mono text-xs font-semibold">
                  {Math.round(selectedSource.dominant.share * 100)}% ·{' '}
                  {Math.round(selectedSource.overallConfidence * 100)}% conf
                </span>
              </div>
              <p className="text-xs opacity-75 m-0">{selectedSource.note}</p>
            </HoloPanel>
          )}

          <div className="pt-1 grid grid-cols-2 gap-2">
            <Link to="/source-analysis" className="btn-secondary !text-xs !py-2">
              Methane &amp; Source <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link to="/predictions" className="btn-primary !text-xs !py-2">
              Risk Projection <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      );
    }

    if (selection.kind === 'aqi') {
      const obs = selection.data;
      const cat = getAqiCategory(obs.aqi);
      const state: DataState = obs.data_source === 'simulated' ? 'demo' : 'live';
      const pollutants = [
        obs.pm25 != null ? { label: 'PM2.5', value: `${obs.pm25} µg/m³` } : null,
        obs.pm10 != null ? { label: 'PM10', value: `${obs.pm10} µg/m³` } : null,
        obs.no2 != null ? { label: 'NO₂', value: `${obs.no2} µg/m³` } : null,
        obs.so2 != null ? { label: 'SO₂', value: `${obs.so2} µg/m³` } : null,
        obs.co != null ? { label: 'CO', value: `${obs.co} mg/m³` } : null,
        obs.o3 != null ? { label: 'O₃', value: `${obs.o3} µg/m³` } : null,
      ].filter((r): r is { label: string; value: string } => r !== null);

      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <DataStateBadge state={state} updatedAt={Date.parse(obs.observed_at)} />
            <FavoriteStar
              name={obs.city}
              state={obs.state}
              latitude={obs.latitude}
              longitude={obs.longitude}
            />
          </div>

          <div className="flex items-baseline gap-2 pb-3 border-b border-[var(--color-border)]">
            <span className="font-mono text-3xl font-semibold" style={{ color: cat.color }}>
              {obs.aqi}
            </span>
            <span className="text-xs font-mono text-muted">CPCB AQI · {cat.label}</span>
          </div>

          <dl className="divide-rule">
            {pollutants.map((p) => (
              <DetailRow key={p.label} label={p.label} value={p.value} mono />
            ))}
            <DetailRow label="Provider" value={obs.data_source} mono />
            <DetailRow label="Observed" value={new Date(obs.observed_at).toLocaleString()} />
            {currentWeather && (
              <DetailRow
                label="Wind"
                value={`${Math.round(currentWeather.wind_speed ?? 0)} km/h · ${Math.round(currentWeather.wind_direction ?? 0)}°`}
                mono
              />
            )}
          </dl>

          {stationForecast && <RiskForecastStrip data={stationForecast} />}

          <div className="pt-1 grid grid-cols-2 gap-2">
            <Link to="/aqi" className="btn-secondary !text-xs !py-2">
              City Chemistry <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <Link to="/weather" className="btn-primary !text-xs !py-2">
              Wind &amp; Met <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      );
    }

    const fire = selection.data;
    return (
      <div className="space-y-4">
        <DataStateBadge state="live" />

        <div className="flex items-baseline gap-2 pb-3 border-b border-[var(--color-border)]">
          <span className="font-mono text-3xl font-semibold text-[#C75A00]">
            {fire.frp.toFixed(1)}
          </span>
          <span className="text-xs font-mono text-muted">MW radiative power</span>
        </div>

        <dl className="divide-rule">
          <DetailRow label="Detection time" value={`${fire.acq_date} ${fire.acq_time} UTC`} mono />
          <DetailRow label="Confidence" value={fire.confidence} />
          <DetailRow label="Brightness" value={`${fire.brightness.toFixed(1)} K`} mono />
          {fire.satellite && <DetailRow label="Satellite" value={fire.satellite} mono />}
          {fireNearestCity && (
            <DetailRow
              label="Nearest city"
              value={`${fireNearestCity.km} km ${fireNearestCity.bearing} of ${fireNearestCity.city.name}`}
            />
          )}
          <DetailRow
            label="Coordinates"
            value={`${fire.latitude.toFixed(3)}, ${fire.longitude.toFixed(3)}`}
            mono
          />
        </dl>

        <div className="pt-1 grid grid-cols-2 gap-2">
          <Link to="/source-analysis" className="btn-secondary !text-xs !py-2">
            Source Attribution <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
          <Link to="/alerts" className="btn-primary !text-xs !py-2">
            Alert Log <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className={focusMode ? 'map-page is-focus' : 'map-page'}>
      <AtmosphericMapShell
        basemap={basemap}
        statusLine={`${visibleCanvasPoints.length} signals · ${demoFlags.aqi && demoFlags.hotspots ? 'reference' : 'updated'} ${lastUpdatedLabel} · F · focus`}
        dock={
          <MapCommandDock
            layers={[
              { key: 'methane', label: 'Methane', active: layers.methane, count: hotspots.length },
              { key: 'aqi', label: 'Air quality', active: layers.aqi, count: aqiData.length },
              { key: 'fires', label: 'Fires', active: layers.fires, count: fires.length },
              { key: 'wind', label: 'Wind', active: layers.wind },
            ]}
            onToggle={toggleLayer}
            basemap={basemap}
            onBasemap={setBasemap}
            onSearch={handleSearch}
            onLocate={handleLocate}
            onFocus={() => setFocusMode((v) => !v)}
            focusMode={focusMode}
          />
        }
        legend={
          <MapLegendStrip
            items={[
              { label: 'Methane', tone: '#B3322C', note: `${hotspots.length}` },
              { label: 'AQI', tone: '#2F4858', note: `${aqiData.length}` },
              { label: 'Active fire', tone: '#C75A00', note: `${fires.length}` },
            ]}
          />
        }
        sheet={
          <StationSheet
            open={selection !== null}
            onClose={() => setSelection(null)}
            title={sheetTitle}
            subtitle={sheetSubtitle}
          >
            {renderSheetDetails()}
          </StationSheet>
        }
        map={
          <MapContainer
            center={initialCenter}
            zoom={searchParams.get('city') ? 8 : 5}
            className="airsense-map-v3"
            preferCanvas
            zoomControl={!isMobile}
            scrollWheelZoom={!isMobile}
            touchZoom
            doubleClickZoom
            wheelPxPerZoomLevel={140}
            wheelDebounceTime={45}
            zoomSnap={0.25}
            zoomDelta={0.5}
            minZoom={4}
            maxZoom={12}
            maxBounds={INDIA_BOUNDS}
            maxBoundsViscosity={0.7}
          >
            <MapFeelController />
            <MapCameraController target={flyTarget} />

            {basemap === 'satellite' ? (
              <TileLayer
                url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                attribution="&copy; Esri"
              />
            ) : (
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap"
              />
            )}

            <ScaleControl position="bottomleft" />

            <MapCanvasLayer
              points={visibleCanvasPoints}
              windDirDeg={currentWeather?.wind_direction ?? 0}
              windSpeedKmh={currentWeather?.wind_speed ?? 0}
              showWind={layers.wind}
              onPick={handleCanvasPick}
            />
          </MapContainer>
        }
      />
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
  action,
}: {
  label: string;
  value: string;
  mono?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className="text-[12.5px] text-muted">{label}</dt>
      <dd className={`flex items-center text-[12.5px] font-medium text-right ${mono ? 'font-mono' : ''}`}>
        {value}
        {action}
      </dd>
    </div>
  );
}
