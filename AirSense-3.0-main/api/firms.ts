const FIRMS_UPSTREAM = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv';
const ALLOWED_DATASETS = new Set([
  'VIIRS_SNPP_NRT',
  'VIIRS_NOAA20_NRT',
  'VIIRS_NOAA21_NRT',
  'MODIS_NRT',
]);
const BBOX_RE = /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/;

function isConfiguredSecret(raw: string | undefined): raw is string {
  const trimmed = raw?.trim();
  if (!trimmed) return false;
  return !/^(paste_your_|your[-_]|replace[-_]|placeholder|example|demo$)/i.test(trimmed);
}

function isValidArea(area: string): boolean {
  if (area === 'world') return true;
  if (!BBOX_RE.test(area)) return false;
  const [w, s, e, n] = area.split(',').map(Number);
  return (
    Number.isFinite(w) &&
    Number.isFinite(s) &&
    Number.isFinite(e) &&
    Number.isFinite(n) &&
    w >= -180 &&
    e <= 180 &&
    s >= -90 &&
    n <= 90 &&
    w < e &&
    s < n
  );
}

/**
 * Vercel Serverless Web Handler proxying validated NASA FIRMS CSV queries with server-side MAP_KEY.
 */
export async function GET(request: Request): Promise<Response> {
  const mapKey = process.env.NASA_FIRMS_MAP_KEY;
  if (!isConfiguredSecret(mapKey)) {
    return Response.json(
      { error: 'NASA_FIRMS_MAP_KEY is not configured on the server.', configured: false },
      { status: 503 },
    );
  }

  const reqUrl = new URL(request.url);
  const dataset = reqUrl.searchParams.get('dataset') ?? 'VIIRS_SNPP_NRT';
  const area = reqUrl.searchParams.get('area') ?? '68.1,6.7,97.4,35.5';
  const rawDays = reqUrl.searchParams.get('days') ?? '1';

  if (!ALLOWED_DATASETS.has(dataset)) {
    return Response.json({ error: 'Unsupported FIRMS dataset.' }, { status: 400 });
  }
  if (!isValidArea(area)) {
    return Response.json({ error: 'Invalid FIRMS area bounding box.' }, { status: 400 });
  }
  const days = Number.parseInt(rawDays, 10);
  if (!Number.isInteger(days) || days < 1 || days > 10) {
    return Response.json({ error: 'Invalid FIRMS day range (1-10).' }, { status: 400 });
  }

  const targetUrl = `${FIRMS_UPSTREAM}/${encodeURIComponent(mapKey)}/${dataset}/${area}/${days}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      headers: { Accept: 'text/csv,text/plain' },
      signal: AbortSignal.timeout(10000),
    });

    const csvText = await upstream.text();
    if (/invalid\s*map_key|exceed/i.test(csvText) && !csvText.includes('latitude,longitude')) {
      return Response.json({ error: csvText.trim().slice(0, 140) }, { status: 502 });
    }

    return new Response(csvText, {
      status: upstream.status,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Upstream NASA FIRMS request failed.' },
      { status: 502 },
    );
  }
}
