import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { V2SettingsView } from '../v2/components/V2SettingsView'

vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    profile: { id: 'u1', full_name: 'دکتر مهدی امیری', role: 'owner', clinic_id: 'c1' },
  }),
}))

describe('Phase 42 (updated by Phase 49) — Sole v2 shell with zero classic switcher', () => {
  it('does not render any classic view switcher row in V2SettingsView', () => {
    render(<V2SettingsView onOpenLegacyRoute={vi.fn()} />)
    expect(screen.queryByText('نمای کلاسیک')).toBeNull()
    expect(screen.queryByText('نمای قبلی')).toBeNull()
  })

  it('mounts V2App for empty/#//#/v2/#/classic routes in Layout.tsx', () => {
    const layoutSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/Layout.tsx'),
      'utf8'
    )
    expect(layoutSource).toContain("currentHash === ''")
    expect(layoutSource).toContain("currentHash === '#/'")
    expect(layoutSource).toContain("currentHash.startsWith('#/v2')")
    expect(layoutSource).toContain("currentHash.startsWith('#/classic')")
  })
})
