import { describe, it, expect } from 'vitest'
import { buildPrintDocument } from './printDocument'

describe('print document under deployment CSP', () => {
  it('loads toolbar code from the same origin without inline scripts or handlers', () => {
    const html = buildPrintDocument({ title: 'رسید', styles: '', bodyHtml: '<p>پرداخت</p>', shareText: "بیمار 'الف'" })
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    expect(parsed.querySelector('script[src]')?.getAttribute('src')).toMatch(/print-toolbar\.js$/)
    expect([...parsed.scripts].every((script) => !script.textContent?.trim())).toBe(true)
    expect(parsed.querySelector('[onclick]')).toBeNull()
    expect(parsed.querySelector('[data-share-text]')?.getAttribute('data-share-text')).toBe("بیمار 'الف'")
  })
})
