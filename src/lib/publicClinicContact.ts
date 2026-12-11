/** Public, explicitly configured clinic data only. No sample address fallback. */
export function publicClinicContact(env: Record<string, unknown>) {
  const text = (key: string) => (typeof env[key] === 'string' ? (env[key] as string).trim() || null : null)
  const rawPhone = text('VITE_CLINIC_PHONE')
  const latText = text('VITE_CLINIC_LAT')
  const lngText = text('VITE_CLINIC_LNG')
  const lat = Number(latText),
    lng = Number(lngText)
  return {
    phone: rawPhone && /^\+?[0-9]{7,15}$/.test(rawPhone) ? rawPhone : null,
    address: text('VITE_CLINIC_ADDRESS'),
    hours: text('VITE_CLINIC_HOURS'),
    coordinates:
      latText && lngText && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
        ? { lat, lng }
        : null,
  }
}
