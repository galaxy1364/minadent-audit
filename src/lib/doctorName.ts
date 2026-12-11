/**
 * Ensures a doctor's display name always has a single leading `دکتر ` prefix,
 * preventing duplicate honorifics like `دکتر دکتر سارا رضایی` when the stored
 * record already begins with `دکتر`.
 */
export function formatDoctorTitle(name?: string | null, fallback = 'پزشک'): string {
  const clean = (name || '').trim().replace(/^(دکتر\s+)+/g, '')
  return clean ? `دکتر ${clean}` : fallback
}

/**
 * Canonical doctor name key for reconciling legacy `doctors` rows (e.g. "دکتر مینا مازندارنی")
 * with `staff` rows (e.g. "مینا مازندارنی") when `staff_id` has not been backfilled yet.
 */
export function normalizeDoctorIdentityName(raw?: string | null): string {
  return (raw || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c/g, ' ')
    .trim()
    .replace(/^(دکتر\s+)+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
