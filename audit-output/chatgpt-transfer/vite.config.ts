import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// PORT/BASE_PATH are set by the Replit artifact runner for local dev.
// On a standalone host (e.g. Vercel, which only runs `vite build`, never
// `vite dev`/`vite preview`), neither is set — fall back to sane defaults
// so the same repo builds correctly on both platforms.
const rawPort = process.env.PORT;
const port = rawPort ? Number(rawPort) : 5173;

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  root: path.resolve(import.meta.dirname),
  plugins: [react()],
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-supabase': ['@supabase/supabase-js'],
          // MOD-BUILD-001 | `dexie-react-hooks` removed from this chunk list.
          //
          // Every other entry here names a package the app actually imports;
          // this one did not. `useLiveQuery` is not called anywhere in src/,
          // e2e/ or the scripts — the app reads from Dexie directly. Listing a
          // package in `manualChunks` is not free, though: Rollup treats each
          // name as a module to resolve, so an entry for a package that is not
          // installed fails the production build outright with
          // "Could not resolve entry module".
          //
          // Type checking never caught this, because the name appears here as
          // a string, not an import — so `tsc` was green while `pnpm build`
          // could not produce a bundle.
          'vendor-dexie': ['dexie'],
          'vendor-charts': ['recharts'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
