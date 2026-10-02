/**
 * Read-only compatibility probe against production Supabase.
 *
 * The branch changes two things that touch existing rows: it stopped writing
 * `void` in favour of `cancelled`, and it routes every payment read through the
 * canonical isPaymentCounted / isPaymentVoided predicates. Both are safe only if
 * the rows already in production are shaped the way the new code assumes — and
 * they are real records, not fixtures.
 *
 * So: sample what is actually stored, and report anything the new code would
 * misread. Read-only; the service key is used for visibility, not to write.
 *
 * Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node probe-production.mjs
 */

import { requireEnv, getJson, probeColumn } from './lib/supabase-inspect.mjs'

const { url, key } = requireEnv()

const tally = (rows, field) => {
  const out = {}
  for (const r of rows) out[String(r[field])] = (out[String(r[field])] ?? 0) + 1
  return out
}

const money = (n) => n.toLocaleString('en-US')

// ── 1. Payment statuses: the change that can mislabel existing rows ──────────
// These three sets mirror src/lib/finance.ts. They are duplicated here because
// this script runs under bare node and cannot import the TypeScript module — so
// they are pinned by src/lib/paymentPolicyParity.test.ts, which fails if
// finance.ts moves and this file does not follow.
const VOIDED = new Set(['cancelled', 'failed'])
// finance.ts:41 — pending currently does NOT count toward a balance.
const PENDING_COUNTS = false

const pay = await getJson(url, key, 'payments?select=id,status,amount,encounter_id,implant_case_id,patient_id&limit=2000', {
  Prefer: 'count=exact',
})
const payTotal = pay.count

if (pay.error) {
  console.log(`payments: ERROR ${pay.status} ${pay.detail ?? ''}`)
} else if (payTotal !== null && payTotal > pay.data.length) {
  console.log(`payments: WARNING only ${pay.data.length} of ${payTotal} rows read — tallies below are partial`)
} else {
  const statuses = tally(pay.data, 'status')
  console.log('payment status values actually stored:')
  for (const [k, v] of Object.entries(statuses)) {
    const known = VOIDED.has(k) || k === 'completed' || k === 'pending'
    console.log(`  ${k.padEnd(12)} ${String(v).padStart(4)}   ${known ? '' : '  <-- not in the finance.ts vocabulary'}`)
  }

  const amountOf = (p) => Number(p.amount || 0)
  const totalSum = pay.data.reduce((a, p) => a + amountOf(p), 0)

  // `void` is deliberately NOT in VOIDED: finance.ts:90 recognises only
  // 'cancelled' and 'failed'. A legacy 'void' row is therefore neither counted
  // nor voided, and duplicatePayment.ts:75 would treat it as a live payment.
  const legacyVoid = pay.data.filter((p) => p.status === 'void')
  if (legacyVoid.length) {
    console.log(`\n  WARNING ${legacyVoid.length} legacy 'void' payment(s): isPaymentVoided('void') is false,`)
    console.log('           so these are excluded from balances but still count as existing entries')
    console.log('           for duplicate detection (duplicatePayment.ts:75).')
  }

  // Split the excluded money by REASON. An earlier version of this script
  // printed the single excluded total as "the difference the pending policy
  // withholds", which is wrong whenever the gap is voided money rather than
  // pending money — and voided money is not withheld, it never counted.
  const voided = pay.data.filter((p) => VOIDED.has(p.status))
  const pending = pay.data.filter((p) => p.status === 'pending')
  const other = pay.data.filter((p) => !VOIDED.has(p.status) && p.status !== 'pending' && p.status !== 'completed')
  const voidedSum = voided.reduce((a, p) => a + amountOf(p), 0)
  const pendingSum = pending.reduce((a, p) => a + amountOf(p), 0)

  console.log(`\n  total rows ${pay.data.length}, sum of all amounts: ${money(totalSum)}`)
  console.log('  excluded, by reason:')
  console.log(`    voided  (cancelled/failed, never counted): ${String(voided.length).padStart(3)} rows  ${money(voidedSum)}`)
  console.log(`    pending (currently withheld by policy)   : ${String(pending.length).padStart(3)} rows  ${money(pendingSum)}`)
  if (other.length) {
    console.log(`    other   (unrecognised status)            : ${String(other.length).padStart(3)} rows  ${money(other.reduce((a, p) => a + amountOf(p), 0))}`)
  }

  // "Counted toward balance" is a claim about calcPatientBalance, which is
  // isPaymentCounted(p) && !p.implant_case_id (finance.ts:143). Both terms are
  // applied here so the number matches what a patient would actually be shown.
  const counted = pay.data.filter((p) => p.status === 'completed' && !p.implant_case_id)
  const countedSum = counted.reduce((a, p) => a + amountOf(p), 0)
  console.log(`\n  counted toward balance (completed, non-implant): ${counted.length} rows  ${money(countedSum)}`)
  if (!PENDING_COUNTS && pending.length) {
    console.log(`  pending is withheld only because PAYMENT_PENDING_COUNTS_TOWARD_BALANCE is false (finance.ts:41)`)
  }

  const withImplant = pay.data.filter((p) => p.implant_case_id).length
  const withEncounter = pay.data.filter((p) => p.encounter_id).length
  console.log(`  rows carrying encounter_id: ${withEncounter}, implant_case_id: ${withImplant} (excluded from balance)`)
}

// ── 2. Does sync_version exist? The branch falls back when it does not. ──────
const TABLES = ['patients', 'appointments', 'encounters', 'payments', 'perio_exams', 'ortho_exams', 'treatments']
console.log('\nsync_version presence (a 400 proves the column is absent; anything else is inconclusive):')
let inconclusive = 0
for (const t of TABLES) {
  const r = await probeColumn(url, key, t, 'sync_version')
  if (r.verdict === 'unknown') inconclusive++
  const label = {
    present: 'present',
    absent: 'ABSENT (fallback path will engage)',
    unknown: `UNKNOWN — probe inconclusive (HTTP ${r.status}), do NOT read this as present`,
  }[r.verdict]
  console.log(`  ${t.padEnd(16)} ${label}`)
}
if (inconclusive) {
  console.log(`\n  ${inconclusive} of ${TABLES.length} probes were inconclusive. Re-run before trusting this section.`)
}