import fs from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildPrintDocument } from '../lib/printDocument'
import { Button, Badge, Card, EmptyState } from '../components/ui'
import { BillingExpenseModal } from '../components/billing/BillingExpenseModal'

describe('Phase 17 — DS-P04 Self-Hosted Print Font, DS-K-hit Catalog & BillingExpenseModal', () => {
  it('DS-P04: buildPrintDocument embeds self-hosted Vazirmatn @font-face with zero CDN URLs and guards </style>', () => {
    const html = buildPrintDocument({
      title: 'رسید مالی',
      styles: 'body { color: #0f172a; } </style><script>alert(1)</script>',
      bodyHtml: '<p>سلام</p>',
      shareText: 'متن رسید',
    })

    expect(html).toContain('dir="rtl" lang="fa"')
    expect(html).toContain("font-family: 'Vazirmatn'")
    expect(html).toContain('fonts/vazirmatn-arabic-wght-normal.woff2')
    expect(html).toContain('fonts/vazirmatn-latin-wght-normal.woff2')
    expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net/i)
    expect(html).toContain('<\\/style')
  })

  it('DS-K-hit: core UI catalog renders cleanly and design-system tokens JSON/CSS exist', () => {
    const tokensCss = path.resolve(process.cwd(), 'design-system/tokens.css')
    const tokensJson = path.resolve(process.cwd(), 'design-system/tokens.json')
    expect(fs.existsSync(tokensCss)).toBe(true)
    expect(fs.existsSync(tokensJson)).toBe(true)
    expect(fs.statSync(tokensCss).size).toBeGreaterThan(500)
    expect(fs.statSync(tokensJson).size).toBeGreaterThan(500)

    const catalogHtml = renderToStaticMarkup(
      <div>
        <Card>
          <Badge color="success">فعال</Badge>
          <Button>ثبت</Button>
          <EmptyState icon={<span>•</span>} title="خالی" description="توضیح" />
        </Card>
      </div>
    )
    expect(catalogHtml).toContain('فعال')
    expect(catalogHtml).toContain('ثبت')
    expect(catalogHtml).toContain('خالی')
  })

  it('renders BillingExpenseModal cleanly when closed (SSR)', () => {
    const html = renderToStaticMarkup(
      <BillingExpenseModal
        open={false}
        onClose={() => {}}
        editing={false}
        step={0}
        onStepChange={() => {}}
        onFinish={() => {}}
        saving={false}
        expenseForm={{
          category: '',
          amount: '',
          date: '2026-12-18',
          payment_method: 'cash',
          description: '',
        }}
        setExpenseForm={() => {}}
        paymentMethodOptions={[{ value: 'cash', label: 'نقدی' }]}
      />
    )
    expect(html).toBe('')
  })
})
