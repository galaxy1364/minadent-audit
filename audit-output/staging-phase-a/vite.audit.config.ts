import { defineConfig, mergeConfig } from 'vite'
import path from 'path'
import baseConfig from './vite.config'

/**
 * ENA DENTAL AUDIT — MINADENT v1.236.72
 * PHASE A ISOLATED TEST BUILD CONFIGURATION
 *
 * CRITICAL COMPLIANCE REQUIREMENTS:
 * 1. Independent outDir: Writes ONLY to 'dist/audit-public', never touching 'dist/public'.
 * 2. Build-Time Static Environment Replacement: Vite inlines VITE_* at build time.
 *    Using RFC 2606 reserved '.invalid' top-level domain guarantees that even if
 *    code executes outside sandbox isolation, DNS resolution is guaranteed to fail.
 * 3. No real Supabase URL or credentials exist in this build.
 */
export default mergeConfig(baseConfig, {
  build: {
    outDir: path.resolve(__dirname, 'dist/audit-public'),
    emptyOutDir: true,
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://audit-quarantine.supabase.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('audit-mock-anon-key-000000000000'),
  },
})
