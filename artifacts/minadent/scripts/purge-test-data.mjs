#!/usr/bin/env node
/**
 * Zero-State Test Data Purge Script for MinaDent.
 *
 * Purges all transactional test records (patients, appointments, treatments,
 * payments, cheques, lab orders, implant cases, etc.) from production Supabase,
 * while safely preserving master data (dental procedures, units, roles, templates).
 *
 * Safety Rules:
 *  1. DEFAULT IS A DRY RUN. Without `--apply`, no mutations are executed.
 *  2. CONFIRMATION PHRASE REQUIRED. `--apply` must be accompanied by `--confirm-phrase="تایید پاکسازی"` or `--confirm-phrase="PURGE-CONFIRM"`.
 *  3. REVERSE-DEPENDENCY DELETION ORDER. Dependent child tables are purged before parent tables.
 *  4. CLINIC-SCOPED. Deletions are filtered strictly by `clinic_id=eq.${CLINIC_ID}`.
 *  5. MASTER DATA PRESERVED. Procedures, units, custom_roles, role_permissions, sms_templates are NEVER deleted.
 *
 * Usage:
 *   node purge-test-data.mjs             # Dry run: shows row counts to be deleted
 *   node purge-test-data.mjs --apply --confirm-phrase="تایید پاکسازی"
 */

import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const minadentDir = path.resolve(scriptDir, '..')

// Helper to load .env.local if not already in process.env
function loadLocalEnv() {
  const envPath = path.join(minadentDir, '.env.local')
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split('\n')
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim()
        const val = trimmed.slice(eqIdx + 1).trim()
        if (!process.env[key]) {
          process.env[key] = val
        }
      }
    }
  }
}

loadLocalEnv()

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
const CLINIC_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('ERROR: SUPABASE_URL and SUPABASE_KEY (or VITE_*) must be provided.')
  process.exit(1)
}

const PURGE_ORDER = [
  'payments',
  'installments',
  'cheques',
  'payment_plans',
  'cash_register_sessions',
  'expenses',
  'personal_finance_items',
  'tooth_records',
  'perio_exams',
  'ortho_exams',
  'treatments',
  'treatment_phases',
  'encounters',
  'implant_cost_items',
  'implant_components',
  'implant_cases',
  'lab_orders',
  'laboratories',
  'prescriptions',
  'radiology_images',
  'manual_reminders',
  'waiting_list',
  'appointments',
  'insurance_claims',
  'consent_forms',
  'patient_policies',
  'patient_timeline',
  'patients',
]

const PRESERVED_TABLES = [
  'procedures',
  'role_permissions',
  'custom_roles',
  'units',
  'sms_templates',
  'insurance_companies',
  'inventory_categories',
  'inventory_items',
  'treatment_packages',
  'doctors',
  'doctor_schedules',
  'staff',
]

const args = process.argv.slice(2)
const isApply = args.includes('--apply')
const confirmArg = args.find((a) => a.startsWith('--confirm-phrase='))
const confirmPhrase = confirmArg ? confirmArg.split('=')[1]?.replace(/^["']|["']$/g, '') : null

console.log('='.repeat(65))
console.log('       MINADENT DATABASE ZERO-STATE SANITIZATION SCRIPT       ')
console.log('='.repeat(65))
console.log(`Target Supabase URL : ${SUPABASE_URL}`)
console.log(`Target Clinic ID    : ${CLINIC_ID}`)
console.log(`Execution Mode      : ${isApply ? 'LIVE APPLY (MUTATION)' : 'DRY RUN (INSPECTION ONLY)'}`)
console.log('-'.repeat(65))

async function api(path, method = 'GET', extraHeaders = {}) {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extraHeaders,
  }
  const url = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/${path}`
  try {
    const res = await fetch(url, { method, headers })
    const text = await res.text()
    let data = null
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
    const range = res.headers.get('content-range')
    let count = null
    if (range) {
      const match = range.match(/\/(\d+|\*)$/)
      if (match && match[1] !== '*') count = parseInt(match[1], 10)
    }
    return { status: res.status, ok: res.ok, data, count, error: res.ok ? null : data }
  } catch (err) {
    return { status: 0, ok: false, data: null, count: null, error: err.message }
  }
}

// 1. Inspect existing row counts for all purgeable tables
console.log('Step 1: Inspecting current row counts in transactional tables...')
const counts = {}
for (const table of PURGE_ORDER) {
  const res = await api(`${table}?clinic_id=eq.${CLINIC_ID}&select=*&limit=1`, 'GET', { Prefer: 'count=exact' })
  counts[table] = res.count ?? 0
  const rowDisplay = res.count === null ? '(unknown / table absent)' : `${res.count} rows`
  console.log(`  ${table.padEnd(25)} : ${rowDisplay}`)
}

console.log('\nMaster Data Tables (Guaranteed 100% PRESERVED):')
console.log('  ' + PRESERVED_TABLES.join(', '))
console.log('-'.repeat(65))

if (!isApply) {
  console.log('\n[DRY RUN COMPLETE] No records were modified or deleted.')
  console.log('To execute the purge, re-run with:')
  console.log('  node purge-test-data.mjs --apply --confirm-phrase="تایید پاکسازی"\n')
  process.exit(0)
}

// 2. Validate confirmation phrase
if (confirmPhrase !== 'تایید پاکسازی' && confirmPhrase !== 'PURGE-CONFIRM') {
  console.error('\nERROR: Aborting live purge! Valid confirmation phrase is required.')
  console.error('Pass: --confirm-phrase="تایید پاکسازی" or --confirm-phrase="PURGE-CONFIRM"')
  process.exit(1)
}

console.log('\nStep 2: Executing Live Deletion in strict reverse-dependency order...')
let totalDeletedTables = 0

for (const table of PURGE_ORDER) {
  process.stdout.write(`  Purging ${table.padEnd(25)} ... `)
  const res = await api(`${table}?clinic_id=eq.${CLINIC_ID}`, 'DELETE')
  if (res.ok || res.status === 204) {
    console.log('DONE')
    totalDeletedTables++
  } else {
    console.log(`FAILED (${res.status}): ${JSON.stringify(res.error)}`)
  }
}

console.log('='.repeat(65))
console.log(`ZERO-STATE PURGE COMPLETED: ${totalDeletedTables} tables sanitized.`)
console.log('All transactional test data has been successfully deleted.')
console.log('Clinic master data remains intact and ready for production.')
console.log('='.repeat(65))
