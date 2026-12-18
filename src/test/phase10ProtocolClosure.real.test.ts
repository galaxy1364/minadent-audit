import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { demoData } from '../lib/demoData'

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')

describe('Phase 10 — Protocol Closure, Haptics Policy Guard & Lab Delivery Parity', () => {
  it('MD-TST-G16-0001: haptics.ts gates navigator.vibrate on navigator.userActivation', () => {
    const src = read('src/lib/haptics.ts')
    expect(src).toContain('userActivation')
    expect(src).toContain('hasBeenActive')
    expect(src).toContain('if (canVibrate) navigator.vibrate')
  })

  it('MD-TST-G16-0002: PatientDetail maps both sent and sent_to_lab lab orders to ارسال‌شده', () => {
    const src = read('src/components/patient-detail/PatientLabOrdersTab.tsx')
    expect(src).toContain("status === 'sent_to_lab' || status === 'sent'")
    expect(src).toContain("badgeText: 'ارسال‌شده'")
  })

  it('MD-TST-G16-0003: demoData seeds both sent and arrived lab orders for live delivery verification', () => {
    const seed = demoData()
    const statuses = seed.rows.lab_orders.map((o) => o.status)
    expect(statuses).toContain('sent')
    expect(statuses).toContain('arrived')
  })
})
