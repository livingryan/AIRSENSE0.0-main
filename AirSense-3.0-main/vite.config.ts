import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      // Avoid browser CORS blocks when forwarding X-API-Key to OpenAQ v3
      '/api/openaq': {
        target: 'https://api.openaq.org/v3',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/openaq/, ''),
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
});
