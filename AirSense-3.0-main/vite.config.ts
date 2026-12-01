import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

const OPENAQ_PATH_RE = /^(locations|locations\/\d{1,12}|locations\/\d{1,12}\/latest)$/;
const OPENAQ_ALLOWED_PARAMS = new Set(['bbox', 'coordinates', 'radius', 'limit', 'page', 'countries_id']);
const NUMERIC_CSV_RE = /^-?\d+(?:\.\d+)?(?:,-?\d+(?:\.\d+)?){1,3}$/;
const FIRMS_ALLOWED_DATASETS = new Set([
  'VIIRS_SNPP_NRT',
  'VIIRS_NOAA20_NRT',
  'VIIRS_NOAA21_NRT',
  'MODIS_NRT',
]);

function getServerSecret(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (/^(paste_your_|your[-_]|replace[-_]|placeholder|example|demo$)/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const openaqKey = getServerSecret(env.OPENAQ_API_KEY ?? env.VITE_OPENAQ_API_KEY);
  const firmsKey = getServerSecret(env.NASA_FIRMS_MAP_KEY ?? env.VITE_NASA_FIRMS_MAP_KEY);

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api/openaq': {
          target: 'https://api.openaq.org/v3',
          changeOrigin: true,
          headers: openaqKey ? { 'X-API-Key': openaqKey } : undefined,
          bypass(req, res) {
            if (!openaqKey) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'OPENAQ_API_KEY is not configured.', configured: false }));
              return false;
            }
            const parsed = new URL(req.url ?? '/api/openaq', 'http://localhost');
            const rawPath = (parsed.searchParams.get('path') ?? 'locations').replace(/^\/+/, '').trim();
            if (!OPENAQ_PATH_RE.test(rawPath)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Invalid OpenAQ path parameter.' }));
              return false;
            }
            return undefined;
          },
          rewrite(reqUrl) {
            const parsed = new URL(reqUrl, 'http://localhost');
            const rawPath = (parsed.searchParams.get('path') ?? 'locations').replace(/^\/+/, '').trim();
            const safePath = OPENAQ_PATH_RE.test(rawPath) ? rawPath : 'locations';
            const upstreamParams = new URLSearchParams();
            for (const [k, v] of parsed.searchParams.entries()) {
              if (k === 'path' || !OPENAQ_ALLOWED_PARAMS.has(k)) continue;
              if ((k === 'bbox' || k === 'coordinates') && !NUMERIC_CSV_RE.test(v)) continue;
              if ((k === 'radius' || k === 'limit' || k === 'page' || k === 'countries_id') && !/^\d{1,6}$/.test(v)) {
                continue;
              }
              upstreamParams.set(k, v);
            }
            const qs = upstreamParams.toString();
            return `/${safePath}${qs ? `?${qs}` : ''}`;
          },
        },
        '/api/firms': {
          target: 'https://firms.modaps.eosdis.nasa.gov',
          changeOrigin: true,
          bypass(req, res) {
            if (!firmsKey) {
              res.statusCode = 503;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'NASA_FIRMS_MAP_KEY is not configured.', configured: false }));
              return false;
            }
            const parsed = new URL(req.url ?? '/api/firms', 'http://localhost');
            const dataset = parsed.searchParams.get('dataset') ?? 'VIIRS_SNPP_NRT';
            const area = parsed.searchParams.get('area') ?? '68.1,6.7,97.4,35.5';
            const days = Number.parseInt(parsed.searchParams.get('days') ?? '1', 10);
            const validArea = area === 'world' || NUMERIC_CSV_RE.test(area);
            if (!FIRMS_ALLOWED_DATASETS.has(dataset) || !validArea || !Number.isInteger(days) || days < 1 || days > 10) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Invalid FIRMS parameters.' }));
              return false;
            }
            return undefined;
          },
          rewrite(reqUrl) {
            const parsed = new URL(reqUrl, 'http://localhost');
            const dataset = parsed.searchParams.get('dataset') ?? 'VIIRS_SNPP_NRT';
            const area = parsed.searchParams.get('area') ?? '68.1,6.7,97.4,35.5';
            const days = parsed.searchParams.get('days') ?? '1';
            return `/api/area/csv/${encodeURIComponent(firmsKey ?? '')}/${dataset}/${area}/${days}`;
          },
        },
      },
    },
    optimizeDeps: {
      include: [
        'react-router-dom',
        'recharts',
        'leaflet',
        'react-leaflet',
        'date-fns',
        '@supabase/supabase-js',
        // Cinematic experience (lazy-loaded route only)
        'three',
        'gsap',
      ],
    },
    build: {
      rollupOptions: {
        output: {
          // Isolate heavy route libraries cleanly for mobile and desktop caching
          manualChunks(id) {
            if (/node_modules[\\/]three[\\/]/.test(id)) return 'three';
            if (/node_modules[\\/]gsap[\\/]/.test(id)) return 'gsap';
            if (/node_modules[\\/](leaflet|react-leaflet)[\\/]/.test(id)) return 'leaflet';
            if (/node_modules[\\/]recharts[\\/]/.test(id)) return 'recharts';
            if (/node_modules[\\/]@supabase[\\/]/.test(id)) return 'supabase';
            if (/node_modules[\\/](react-dom|react-router|react-router-dom|react)[\\/]/.test(id)) return 'vendor';
            return undefined;
          },
        },
      },
    },
  };
});
