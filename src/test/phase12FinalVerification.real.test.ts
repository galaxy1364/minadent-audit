import fs from 'node:fs'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PatientTimelineTab } from '../components/patient-detail/PatientTimelineTab'

function walkFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) results.push(...walkFiles(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full)
  }
  return results
}

describe('Phase 12 — Timeline Modular Extraction & Document Protocol Closure', () => {
  it('MD-TST-G18-0001: PatientTimelineTab renders empty state when timeline is empty', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientTimelineTab, {
        timeline: [],
        timelineIcons: { default: React.createElement('span', null, '•') },
      })
    )
    expect(html).toContain('رویدادی ثبت نشده')
    expect(html).toContain('تایم‌لاین این بیمار خالی است')
  })

  it('MD-TST-G18-0002: PatientTimelineTab renders events with dark-mode contrast classes', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientTimelineTab, {
        timeline: [
          {
            id: 'evt-1',
            clinic_id: 'c-1',
            patient_id: 'p-1',
            event_type: 'treatment',
            title: 'ترمیم کامپوزیت دندان ۴۶',
            description: 'تکمیل شد با موفقیت',
            event_date: '2026-12-10',
            created_at: '2026-12-10T10:00:00Z',
          } as never,
        ],
        timelineIcons: { default: React.createElement('span', null, '★') },
      })
    )
    expect(html).toContain('patient-timeline-event')
    expect(html).toContain('ترمیم کامپوزیت دندان ۴۶')
    expect(html).toContain('تکمیل شد با موفقیت')
    expect(html).toContain('dark:text-slate-100')
    expect(html).toContain('dark:bg-slate-700')
  })

  it('MD-TST-G18-0003: Zero native window.alert/confirm/prompt calls remain in src/', () => {
    const dirs = ['src/lib', 'src/pages', 'src/components']
    const hits: string[] = []
    for (const dir of dirs) {
      for (const file of walkFiles(path.resolve(process.cwd(), dir))) {
        const content = fs.readFileSync(file, 'utf8')
        if (/window\.(alert|confirm|prompt)\(/.test(content)) hits.push(file)
      }
    }
    expect(hits).toEqual([])
  })
})
