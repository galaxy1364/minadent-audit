/**
 * Ensures a doctor's display name always has a single leading `دکتر ` prefix,
 * preventing duplicate honorifics like `دکتر دکتر سارا رضایی` when the stored
 * record already begins with `دکتر`.
 */
export function formatDoctorTitle(name?: string | null, fallback = 'پزشک'): string {
  const clean = (name || '').trim().replace(/^(دکتر\s+)+/g, '')
  return clean ? `دکتر ${clean}` : fallback
}
