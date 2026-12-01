const OPENAQ_UPSTREAM = 'https://api.openaq.org/v3';
const ALLOWED_PATH_RE = /^(locations|locations\/\d{1,12}|locations\/\d{1,12}\/latest)$/;
const ALLOWED_PARAMS = new Set(['bbox', 'coordinates', 'radius', 'limit', 'page', 'countries_id']);
const NUMERIC_CSV_RE = /^-?\d+(\.\d+)?(,-?\d+(\.\d+)?){1,3}$/;

function isConfiguredSecret(raw: string | undefined): raw is string {
  const trimmed = raw?.trim();
  if (!trimmed) return false;
  return !/^(paste_your_|your[-_]|replace[-_]|placeholder|example|demo$)/i.test(trimmed);
}

/**
 * Vercel Serverless Web Handler proxying validated OpenAQ v3 requests with server-side X-API-Key.
 */
export async function GET(request: Request): Promise<Response> {
  const apiKey = process.env.OPENAQ_API_KEY;
  if (!isConfiguredSecret(apiKey)) {
    return Response.json(
      { error: 'OPENAQ_API_KEY is not configured on the server.', configured: false },
      { status: 503 },
    );
  }

  const reqUrl = new URL(request.url);
  const rawPath = (reqUrl.searchParams.get('path') ?? 'locations').replace(/^\/+/, '').trim();
  if (!ALLOWED_PATH_RE.test(rawPath)) {
    return Response.json({ error: 'Invalid OpenAQ path parameter.' }, { status: 400 });
  }

  const upstreamParams = new URLSearchParams();
  for (const [key, value] of reqUrl.searchParams.entries()) {
    if (key === 'path' || !ALLOWED_PARAMS.has(key)) continue;
    if ((key === 'bbox' || key === 'coordinates') && !NUMERIC_CSV_RE.test(value)) {
      return Response.json({ error: `Invalid ${key} format.` }, { status: 400 });
    }
    if ((key === 'radius' || key === 'limit' || key === 'page' || key === 'countries_id') && !/^\d{1,6}$/.test(value)) {
      return Response.json({ error: `Invalid ${key} integer.` }, { status: 400 });
    }
    upstreamParams.set(key, value);
  }

  const qs = upstreamParams.toString();
  const targetUrl = `${OPENAQ_UPSTREAM}/${rawPath}${qs ? `?${qs}` : ''}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'X-API-Key': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });

    const bodyText = await upstream.text();
    return new Response(bodyText, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : 'Upstream OpenAQ request failed.' },
      { status: 502 },
    );
  }
}
