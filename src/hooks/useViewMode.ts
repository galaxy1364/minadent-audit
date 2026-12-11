import { useState, useCallback } from 'react'

export function useViewMode<T extends string>(key: string, defaultValue: T): [T, (mode: T) => void] {
  const [viewMode, setViewModeState] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T) || defaultValue
    } catch {
      return defaultValue
    }
  })

  const setViewMode = useCallback(
    (mode: T) => {
      setViewModeState(mode)
      try {
        localStorage.setItem(key, mode)
      } catch {
        // localStorage unavailable or full
      }
    },
    [key]
  )

  return [viewMode, setViewMode]
}
