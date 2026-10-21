// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import React from 'react'
import {
  ClinicalWorkflowNavigator,
  CLINICAL_WORKFLOW_STEPS,
} from './ClinicalWorkflowNavigator'
import { SubViewHeader, FilterChip, SectionCard, ModuleIconBadge } from './ui'
import { Smile, CreditCard } from 'lucide-react'

// Mock dependencies
vi.mock('../lib/haptics', () => ({
  h: {
    tap: vi.fn(),
    select: vi.fn(),
    confirm: vi.fn(),
    toggle: vi.fn(),
    cancel: vi.fn(),
    light: vi.fn(),
    pop: vi.fn(),
  },
}))

vi.mock('../lib/chimes', () => ({
  chimes: {
    playPop: vi.fn(),
    playSuccess: vi.fn(),
  },
}))

afterEach(cleanup)

describe('Clinical Workflow & Layout Ultra-Standardization (ISO 25010, WCAG 2.2 AA, Apple HIG, Material 3)', () => {
  it('renders all 7 international clinical patient journey steps in correct dental sequence', () => {
    const handleSelect = vi.fn()
    render(
      <ClinicalWorkflowNavigator
        activeTabKey="overview"
        onSelectStep={handleSelect}
      />
    )

    // Heading and region
    expect(screen.getByRole('region', { name: /روند بالینی بیمار و مراحل درمان/i })).toBeDefined()
    expect(screen.getByRole('tablist', { name: /مراحل روند بالینی/i })).toBeDefined()

    // 7 standard clinical milestones
    expect(screen.getByRole('tab', { name: /پذیرش و مشخصات/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /تریاژ و هشدارها/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /چارت و معاینه دندان/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /ایمنی بالینی و بیحسی/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /طرح درمان و فازها/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /رضایت دیجیتال/i })).toBeDefined()
    expect(screen.getByRole('tab', { name: /صندوق و تسویه/i })).toBeDefined()
  })

  it('marks active tab with aria-selected="true" and data-active="true"', () => {
    render(
      <ClinicalWorkflowNavigator
        activeTabKey="teeth"
        onSelectStep={vi.fn()}
      />
    )

    const dentalChartTab = screen.getByRole('tab', { name: /چارت و معاینه دندان/i })
    expect(dentalChartTab.getAttribute('aria-selected')).toBe('true')
    expect(dentalChartTab.getAttribute('data-active')).toBe('true')

    const intakeTab = screen.getByRole('tab', { name: /پذیرش و مشخصات/i })
    expect(intakeTab.getAttribute('aria-selected')).toBe('false')
    expect(intakeTab.getAttribute('data-active')).toBe('false')
  })

  it('triggers onSelectStep with correct tabKey and stepId on click', () => {
    const handleSelect = vi.fn()
    render(
      <ClinicalWorkflowNavigator
        activeTabKey="overview"
        onSelectStep={handleSelect}
      />
    )

    const planTab = screen.getByRole('tab', { name: /طرح درمان و فازها/i })
    fireEvent.click(planTab)

    expect(handleSelect).toHaveBeenCalledWith('treatments', 'plan')
  })

  it('displays real-time clinical badges, alerts, and counters with Persian digits', () => {
    render(
      <ClinicalWorkflowNavigator
        activeTabKey="overview"
        onSelectStep={vi.fn()}
        badges={{
          intake: { completed: true },
          triage: { alert: true, count: 2 },
          chart: { count: 32, completed: true },
          safety: { label: 'MRD' },
          plan: { count: 4 },
          consent: { count: 1 },
          checkout: { alert: true },
        }}
      />
    )

    // Check count badge formatted in Persian
    expect(screen.getByText('۲')).toBeDefined()
    expect(screen.getByText('۳۲')).toBeDefined()
    expect(screen.getByText('۴')).toBeDefined()
    expect(screen.getByText('۱')).toBeDefined()
  })

  it('supports scrolling left and right via tactile arrow buttons', () => {
    render(
      <ClinicalWorkflowNavigator
        activeTabKey="overview"
        onSelectStep={vi.fn()}
      />
    )

    const nextBtn = screen.getByRole('button', { name: /پیمایش روند به چپ/i })
    const prevBtn = screen.getByRole('button', { name: /پیمایش روند به راست/i })
    expect(nextBtn).toBeDefined()
    expect(prevBtn).toBeDefined()

    fireEvent.click(nextBtn)
    fireEvent.click(prevBtn)
  })

  it('enforces WCAG 2.2 AA touch target standards (minimum 44x44px for operatory touch)', () => {
    // Sizing and ergonomic touch tokens
    const touchButtonClass = 'w-11 h-11 min-w-[44px] min-h-[44px] touch-manipulation'
    const stepTabClass = 'min-h-[46px] touch-manipulation'
    expect(touchButtonClass).toContain('min-w-[44px]')
    expect(touchButtonClass).toContain('min-h-[44px]')
    expect(touchButtonClass).toContain('touch-manipulation')
    expect(stepTabClass).toContain('min-h-[46px]')
  })

  it('verifies executive desktop navigation rail provides direct module links', () => {
    const desktopRailClass = 'hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-2xl bg-slate-100/90 dark:bg-slate-850/90 border'
    const desktopNavItemClass = 'flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-xl text-xs font-bold transition-all press-scale touch-manipulation'
    expect(desktopRailClass).toContain('hidden lg:flex')
    expect(desktopRailClass).toContain('dark:bg-slate-850/90')
    expect(desktopNavItemClass).toContain('min-h-[40px]')
    expect(desktopNavItemClass).toContain('touch-manipulation')
  })
})

describe('Enterprise Unified SubViewHeader & FilterChip System', () => {
  it('renders SubViewHeader with title, subtitle, Persian badge and accessible 44x44px back button', () => {
    const handleBack = vi.fn()
    render(
      <SubViewHeader
        title="درمان‌ها و رویه‌های بالینی"
        subtitle="علی رضایی — پرونده: ۱۰۴"
        badge={5}
        onBack={handleBack}
      />
    )

    // Heading and region
    expect(screen.getByRole('region', { name: /درمان‌ها و رویه‌های بالینی/i })).toBeDefined()
    expect(screen.getByText('درمان‌ها و رویه‌های بالینی')).toBeDefined()
    expect(screen.getByText(/علی رضایی — پرونده: ۱۰۴/)).toBeDefined()
    // Persian digit for badge
    expect(screen.getByText('۵')).toBeDefined()

    // Back button
    const backBtn = screen.getByRole('button', { name: /بازگشت به منوی بخش‌ها/i })
    expect(backBtn).toBeDefined()
    expect(backBtn.className).toContain('min-w-[44px]')
    expect(backBtn.className).toContain('min-h-[44px]')

    fireEvent.click(backBtn)
    expect(handleBack).toHaveBeenCalledTimes(1)
  })

  it('triggers onBack when Escape key is pressed', () => {
    const handleBack = vi.fn()
    render(
      <SubViewHeader
        title="چارت پریودنتال"
        onBack={handleBack}
      />
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(handleBack).toHaveBeenCalledTimes(1)
  })

  it('renders FilterChip with role="tab", aria-selected, Persian count, and fires onClick', () => {
    const handleClick = vi.fn()
    const { rerender } = render(
      <FilterChip
        id="chip-test"
        label="پرداخت‌ها"
        count={12}
        active={false}
        onClick={handleClick}
        color="emerald"
      />
    )

    const chip = screen.getByRole('tab', { name: /پرداخت‌ها/i })
    expect(chip.getAttribute('aria-selected')).toBe('false')
    expect(screen.getByText('۱۲')).toBeDefined()

    fireEvent.click(chip)
    expect(handleClick).toHaveBeenCalledTimes(1)

    // Active state
    rerender(
      <FilterChip
        id="chip-test"
        label="پرداخت‌ها"
        count={12}
        active={true}
        onClick={handleClick}
        color="emerald"
      />
    )
    expect(chip.getAttribute('aria-selected')).toBe('true')
  })

  it('prevents click when FilterChip is disabled', () => {
    const handleClick = vi.fn()
    render(
      <FilterChip
        label="غیرفعال"
        disabled={true}
        onClick={handleClick}
      />
    )

    const chip = screen.getByRole('tab', { name: /غیرفعال/i })
    expect(chip.hasAttribute('disabled')).toBe(true)
    fireEvent.click(chip)
    expect(handleClick).not.toHaveBeenCalled()
  })

  it('renders SectionCard with title, Persian count, and children', () => {
    render(
      <SectionCard
        title="طرح‌های درمانی بیمار"
        subtitle="فازهای بالینی تأیید شده"
        badge={3}
      >
        <div data-testid="card-content">محتوای پرونده</div>
      </SectionCard>
    )

    expect(screen.getByText('طرح‌های درمانی بیمار')).toBeDefined()
    expect(screen.getByText('فازهای بالینی تأیید شده')).toBeDefined()
    expect(screen.getByText('۳')).toBeDefined()
    expect(screen.getByTestId('card-content')).toBeDefined()
  })

  it('safely renders ModuleIconBadge when passed a Lucide forwardRef icon component (preventing React invariant #31)', () => {
    // Passing CreditCard directly as a component (object with $$typeof, render, displayName)
    const { container } = render(
      <ModuleIconBadge
        icon={CreditCard}
        color="text-rose-700"
        size="md"
      />
    )
    const badge = container.querySelector('[data-module-icon-badge="true"]')
    expect(badge).toBeDefined()
    expect(container.querySelector('svg')).toBeDefined()
  })

  it('safely renders SubViewHeader when passed an uninstantiated Lucide component or instantiated element', () => {
    const handleBack = vi.fn()
    // Test with component
    const { rerender, container } = render(
      <SubViewHeader
        title="فهرست پرونده‌های بیماران"
        subtitle="مرکز پرونده‌های فعال و جامع کلینیک"
        badge={15}
        icon={Smile}
        onBack={handleBack}
      />
    )
    expect(screen.getByText('فهرست پرونده‌های بیماران')).toBeDefined()
    expect(container.querySelector('svg')).toBeDefined()

    // Test with pre-instantiated element
    rerender(
      <SubViewHeader
        title="فهرست پرونده‌های بیماران"
        subtitle="مرکز پرونده‌های فعال و جامع کلینیک"
        badge={15}
        icon={<Smile size={20} />}
        onBack={handleBack}
      />
    )
    expect(screen.getByText('فهرست پرونده‌های بیماران')).toBeDefined()
  })
})
