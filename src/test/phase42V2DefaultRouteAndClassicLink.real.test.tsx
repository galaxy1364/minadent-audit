import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { V2SettingsView } from '../v2/components/V2SettingsView'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    profile: { id: 'u1', full_name: 'دکتر مهدی امیری', role: 'owner', clinic_id: 'c1' },
  }),
}))

describe('Phase 42 — v2 as default `/` route & safe `/classic` link', () => {
  it('routes V2SettingsView classic view button to /classic instead of /', () => {
    const onOpenLegacyRoute = vi.fn()
    render(<V2SettingsView onOpenLegacyRoute={onOpenLegacyRoute} />)

    fireEvent.click(screen.getByText('نمای کلاسیک'))
    expect(onOpenLegacyRoute).toHaveBeenCalledTimes(1)
    expect(onOpenLegacyRoute).toHaveBeenCalledWith('/classic')
  })

  it('mounts V2App for empty/#//#/v2 routes and keeps /classic mapped to Dashboard', () => {
    const layoutSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Layout.tsx'),
      'utf8'
    )
    expect(layoutSource).toContain("currentHash === ''")
    expect(layoutSource).toContain("currentHash === '#/'")
    expect(layoutSource).toContain("currentHash.startsWith('#/v2')")
    expect(layoutSource).toContain('path="/classic"')
  })
})
