import { defineConfig, mergeConfig } from 'vite'
import path from 'path'
import baseConfig from '../../Minadent-Audit/artifacts/minadent/vite.config'

/**
 * ENA DENTAL AUDIT — MINADENT v1.236.72
 * PHASE A OFFLINE AUDIT BUILD SPECIFICATION
 *
 * Enforces:
 * 1. Build outDir redirected to 'dist/audit-public', never touching production 'dist/public'.
 * 2. Strict compile-time inlining of RFC 2606 '.invalid' Supabase endpoints.
 * 3. Empty outDir applied only to the audit output directory.
 */
export default mergeConfig(baseConfig, {
  build: {
    outDir: path.resolve(__dirname, '../../Minadent-Audit/artifacts/minadent/dist/audit-public'),
    emptyOutDir: true,
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://audit-quarantine.supabase.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('audit-mock-anon-key-000000000000'),
  },
})
