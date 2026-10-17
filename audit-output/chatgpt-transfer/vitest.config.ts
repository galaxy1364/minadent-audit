import path from 'node:path'
// `defineConfig` must come from 'vitest/config', not 'vite'. Importing it from
// 'vite' types the result as a plain Vite config, so the `test` block below is
// an excess property and silently untyped — which is why this file had never
// been typechecked (tsconfig.json excludes tests, and the config file was only
// reachable through the test project).
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Dedicated Vitest config, separate from vite.config.ts, because the app's
// vite config requires PORT/BASE_PATH env vars supplied by the dev/build/serve
// workflows. Tests should run standalone without those.
export default defineConfig({
  root: path.resolve(import.meta.dirname),
  plugins: [react()],
  // Provide test-only env vars so the Supabase client doesn't hardcode
  // the real production project URL/key into the test bundle.
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://test-project.supabase.co'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('test-anon-key'),
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      react: path.resolve(import.meta.dirname, 'node_modules/react'),
      'react-dom': path.resolve(import.meta.dirname, 'node_modules/react-dom'),
      'react/jsx-runtime': path.resolve(import.meta.dirname, 'node_modules/react/jsx-runtime'),
      'react/jsx-dev-runtime': path.resolve(import.meta.dirname, 'node_modules/react/jsx-dev-runtime'),
      'lucide-react': path.resolve(import.meta.dirname, 'node_modules/lucide-react'),
      'react-router': path.resolve(import.meta.dirname, 'node_modules/react-router'),
      'react-router-dom': path.resolve(import.meta.dirname, 'node_modules/react-router-dom'),
    },
    dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom', 'lucide-react'],
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    // scripts/ carries the production backup and restore tools. They are plain
    // Node ESM, and their decision functions (what to scrub, what to defer,
    // which column a foreign key error names) are the ones a rollback cannot
    // afford to get wrong, so they are tested like any other code here.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'scripts/**/*.test.mjs'],
    // Each file built its own jsdom: 110 environments accounted for 1272s of
    // a 1338s run, so ~95% of the wall clock was environment setup rather
    // than assertions. `isolate: false` would fix that by sharing state
    // between files, but these tests deliberately collide — they all use the
    // `minadent` IndexedDB name and stub module-level state — so isolation
    // stays on and the parallelism comes from workers instead.
    //
    // Note Vitest 5 dropped `poolOptions`; `maxWorkers` is now top-level.
    pool: 'threads',
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'json-summary', 'html'],
      reportsDirectory: './coverage',
      // Set deliberately low to start. A threshold nobody can meet gets
      // deleted; a threshold that blocks a regression is the point. The real
      // number today is reported by `pnpm run test:coverage`.
      thresholds: {
        statements: 60,
        branches: 50,
        functions: 55,
        lines: 60,
      },
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/lib/supabase.ts',
        'src/lib/appVersion.ts',
        'src/**/index.ts',
      ],
    },
  },
})
