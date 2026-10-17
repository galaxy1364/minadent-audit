import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useViewMode } from './useViewMode'

describe('useViewMode', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('returns default value when localStorage is empty', () => {
    const { result } = renderHook(() => useViewMode<'grid' | 'table'>('test-key', 'grid'))
    expect(result.current[0]).toBe('grid')
  })

  it('restores value from localStorage', () => {
    localStorage.setItem('test-key', 'table')
    const { result } = renderHook(() => useViewMode<'grid' | 'table'>('test-key', 'grid'))
    expect(result.current[0]).toBe('table')
  })

  it('updates state and localStorage when setter is called', () => {
    const { result } = renderHook(() => useViewMode<'grid' | 'table'>('test-key', 'grid'))
    
    act(() => {
      result.current[1]('table')
    })

    expect(result.current[0]).toBe('table')
    expect(localStorage.getItem('test-key')).toBe('table')
  })
})
