import { defineConfig, mergeConfig } from 'vite'
import path from 'path'
import baseConfig from './vite.config'

/**
 * ENA DENTAL AUDIT — MINADENT v1.236.72
 * PHASE A ISOLATED TEST BUILD SPECIFICATION FOR CHATGPT REVIEW
 *
 * NOTE FOR CHATGPT:
 * When this config is placed inside config/, importing baseConfig requires
 * resolving the root project's vite.config.ts:
 * If executed from project root (artifacts/minadent):
 *   import baseConfig from './vite.config'
 * If executed from within config/:
 *   import baseConfig from '../vite.config'
 *
 * Requirements:
 * 1. Independent outDir: Writes ONLY to 'dist/audit-public', never touching 'dist/public'.
 * 2. Static compile-time inlining of RFC 2606 '.invalid' Supabase endpoints.
 * 3. emptyOutDir applied only to the audit output directory.
 */
export default mergeConfig(baseConfig, {
  build: {
    outDir: path.resolve(__dirname, '../dist/audit-public'),
    emptyOutDir: true,
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('http://audit-quarantine.supabase.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('audit-mock-anon-key-000000000000'),
  },
})
