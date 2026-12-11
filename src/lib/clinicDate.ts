import { useEffect, useState } from 'react'

export function clinicLocalDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function useClinicDate(): string {
  const [date, setDate] = useState(() => clinicLocalDate())
  useEffect(() => {
    const tick = () => setDate(clinicLocalDate())
    const timer = setInterval(tick, 1000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return date
}
