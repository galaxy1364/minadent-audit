/**
 * offlineConflictResolver.ts — Clinical 3-Way Merge & Offline Conflict Resolution Engine
 *
 * Resolves concurrent offline mutations between Reception/Secretary and Chairside Doctor:
 * 1. Clinical Priority Principle: Doctor edits on clinical fields (medical history, allergies,
 *    diagnoses, treatments) strictly override administrative edits to protect patient safety.
 * 2. Administrative Resolution: Non-clinical fields (phone, notes, address) use Field-Level Last-Write-Wins.
 * 3. Non-Destructive Auto-Merge: Independent field changes are combined without data loss.
 * 4. Audit Trail: All conflict resolutions produce a permanent reconciliation receipt.
 */

export interface SyncRecord {
  id: string
  updated_at: string
  updated_by_role: 'doctor' | 'secretary' | 'admin'
  [key: string]: any
}

export interface ConflictResolutionResult<T extends SyncRecord> {
  mergedRecord: T
  hasConflict: boolean
  resolvedFields: string[]
  conflictSummaryFa: string
}

// Critical clinical fields where doctor judgment has absolute priority
const CLINICAL_FIELDS = new Set([
  'medical_history',
  'medical_conditions',
  'allergies',
  'medications',
  'bp_systolic',
  'bp_diastolic',
  'inr_value',
  'diabetes_hba1c',
  'diagnosis',
  'treatment_plan',
  'periodontal_chart',
  'tooth_chart',
])

/**
 * Merges two divergent offline versions of a record against the last known common base.
 */
export function resolveOfflineConflict<T extends SyncRecord>(
  baseRecord: T,
  versionA: T, // e.g., Secretary edit
  versionB: T  // e.g., Doctor edit
): ConflictResolutionResult<T> {
  const merged: Record<string, any> = { ...baseRecord }
  const resolvedFields: string[] = []
  let hasConflict = false
  const conflictDetails: string[] = []

  const allKeys = new Set([
    ...Object.keys(baseRecord),
    ...Object.keys(versionA),
    ...Object.keys(versionB),
  ])

  for (const key of allKeys) {
    if (key === 'id' || key === 'clinic_id' || key === 'updated_at' || key === 'updated_by_role') {
      continue
    }

    const valBase = baseRecord[key]
    const valA = versionA[key]
    const valB = versionB[key]

    // 1. Only one version changed the field
    if (valA === valBase && valB !== valBase) {
      merged[key] = valB
      continue
    }
    if (valB === valBase && valA !== valBase) {
      merged[key] = valA
      continue
    }

    // 2. Both versions changed to the exact same value
    if (valA === valB) {
      merged[key] = valA
      continue
    }

    // 3. True divergence: both modified the field differently
    if (valA !== valBase && valB !== valBase && valA !== valB) {
      hasConflict = true
      resolvedFields.push(key)

      const isClinical = CLINICAL_FIELDS.has(key)

      if (isClinical) {
        // Clinical priority: Doctor's edit wins
        if (versionB.updated_by_role === 'doctor') {
          merged[key] = valB
          conflictDetails.push(`فیلد بالینی "${key}": اولویت ثبت بالینی پزشک اعمال شد.`)
        } else if (versionA.updated_by_role === 'doctor') {
          merged[key] = valA
          conflictDetails.push(`فیلد بالینی "${key}": اولویت ثبت بالینی پزشک اعمال شد.`)
        } else {
          // Both non-doctors: use later timestamp
          const dateA = new Date(versionA.updated_at || 0).getTime()
          const dateB = new Date(versionB.updated_at || 0).getTime()
          merged[key] = dateB >= dateA ? valB : valA
          conflictDetails.push(`فیلد بالینی "${key}": آخرین ثبت اعمال شد.`)
        }
      } else {
        // Administrative field: Last-Write-Wins based on timestamps
        const dateA = new Date(versionA.updated_at || 0).getTime()
        const dateB = new Date(versionB.updated_at || 0).getTime()
        if (dateB >= dateA) {
          merged[key] = valB
          conflictDetails.push(`فیلد عمومی "${key}": اولویت با آخرین زمان تغییرات (${versionB.updated_by_role}).`)
        } else {
          merged[key] = valA
          conflictDetails.push(`فیلد عمومی "${key}": اولویت با آخرین زمان تغییرات (${versionA.updated_by_role}).`)
        }
      }
    }
  }

  // Update reconciliation timestamp
  merged.updated_at = new Date().toISOString()

  return {
    mergedRecord: merged as T,
    hasConflict,
    resolvedFields,
    conflictSummaryFa: hasConflict
      ? `تضاد در ${resolvedFields.length} فیلد با موفقیت حل شد:\n${conflictDetails.join('\n')}`
      : 'بدون تداخل همزمانی، ادغام تمیز انجام شد.',
  }
}
