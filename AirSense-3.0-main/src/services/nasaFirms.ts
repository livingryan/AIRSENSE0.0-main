const FIRMS_PROXY = '/api/firms';
const INDIA_AREA = { west: 68.1, south: 6.7, east: 97.4, north: 35.5 };

export interface NasaFirmsHotspot {
  latitude: number;
  longitude: number;
  brightness: number;
  frp: number;
  confidence: string;
  acq_date: string;
  acq_time: string;
  satellite?: string;
}

export interface NasaFirmsResult {
  hotspots: NasaFirmsHotspot[];
  configured: boolean;
  isLive: boolean;
  error: string | null;
}

/**
 * Parses NASA FIRMS VIIRS/MODIS CSV output into typed thermal anomaly objects.
 */
export function parseFirmsCsv(csvText: string): NasaFirmsHotspot[] {
  const trimmed = csvText.trim();
  if (!trimmed) return [];

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const latIdx = header.indexOf('latitude');
  const lngIdx = header.indexOf('longitude');
  if (latIdx === -1 || lngIdx === -1) {
    return [];
  }

  const brightIdx = header.indexOf('brightness') !== -1 ? header.indexOf('brightness') : header.indexOf('bright_ti4');
  const frpIdx = header.indexOf('frp');
  const confIdx = header.indexOf('confidence');
  const dateIdx = header.indexOf('acq_date');
  const timeIdx = header.indexOf('acq_time');
  const satIdx = header.indexOf('satellite');

  const results: NasaFirmsHotspot[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const lat = Number.parseFloat(cols[latIdx] ?? '');
    const lng = Number.parseFloat(cols[lngIdx] ?? '');
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const brightness = brightIdx !== -1 ? Number.parseFloat(cols[brightIdx] ?? '0') : 0;
    const frp = frpIdx !== -1 ? Number.parseFloat(cols[frpIdx] ?? '0') : 0;

    results.push({
      latitude: lat,
      longitude: lng,
      brightness: Number.isFinite(brightness) ? brightness : 0,
      frp: Number.isFinite(frp) ? frp : 0,
      confidence: (confIdx !== -1 ? cols[confIdx] : 'n')?.trim() || 'n',
      acq_date: (dateIdx !== -1 ? cols[dateIdx] : '')?.trim() || '',
      acq_time: (timeIdx !== -1 ? cols[timeIdx] : '')?.trim() || '',
      satellite: satIdx !== -1 ? cols[satIdx]?.trim() : undefined,
    });
  }

  return results;
}

async function queryFirmsDataset(
  dataset: 'VIIRS_SNPP_NRT' | 'VIIRS_NOAA20_NRT' | 'MODIS_NRT',
  areaParam: string,
  days: number,
): Promise<{ hotspots: NasaFirmsHotspot[]; configured: boolean; error: string | null }> {
  const params = new URLSearchParams({
    dataset,
    area: areaParam,
    days: String(days),
  });

  const response = await fetch(`${FIRMS_PROXY}?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'text/csv,text/plain' },
    signal: AbortSignal.timeout(10000),
  });

  if (response.status === 503) {
    return { hotspots: [], configured: false, error: null };
  }

  if (!response.ok) {
    return { hotspots: [], configured: true, error: `FIRMS proxy responded with HTTP ${response.status}` };
  }

  const csvText = await response.text();
  if (/invalid\s*map_key|exceed/i.test(csvText) && !csvText.includes('latitude,longitude')) {
    return { hotspots: [], configured: true, error: csvText.trim().slice(0, 140) };
  }

  return { hotspots: parseFirmsCsv(csvText), configured: true, error: null };
}

/**
 * Fetches active fire / thermal anomalies through the server-side /api/firms proxy, keeping NASA_FIRMS_MAP_KEY server-only.
 */
export async function fetchNasaFirmsHotspots(
  area: 'world' | { west: number; south: number; east: number; north: number } = INDIA_AREA,
  days = 1,
): Promise<NasaFirmsResult> {
  try {
    const areaParam =
      area === 'world' ? 'world' : `${area.west},${area.south},${area.east},${area.north}`;
    const safeDays = Math.max(1, Math.min(10, Math.round(days)));

    const primary = await queryFirmsDataset('VIIRS_SNPP_NRT', areaParam, safeDays);
    if (!primary.configured) {
      return { hotspots: [], configured: false, isLive: false, error: null };
    }
    if (primary.hotspots.length > 0 || primary.error) {
      return {
        hotspots: primary.hotspots,
        configured: true,
        isLive: primary.hotspots.length > 0,
        error: primary.error,
      };
    }

    const noaa = await queryFirmsDataset('VIIRS_NOAA20_NRT', areaParam, Math.max(2, safeDays));
    if (noaa.hotspots.length > 0 || noaa.error) {
      return {
        hotspots: noaa.hotspots,
        configured: true,
        isLive: noaa.hotspots.length > 0,
        error: noaa.error,
      };
    }

    const modis = await queryFirmsDataset('MODIS_NRT', areaParam, Math.max(2, safeDays));
    return {
      hotspots: modis.hotspots,
      configured: true,
      isLive: modis.hotspots.length > 0,
      error: modis.error,
    };
  } catch (err) {
    return {
      hotspots: [],
      configured: true,
      isLive: false,
      error: err instanceof Error ? err.message : 'Unable to reach FIRMS proxy.',
    };
  }
}
