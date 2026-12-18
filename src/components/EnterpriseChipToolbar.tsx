import React, { useEffect, useRef, useState } from 'react'
import { Filter, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'

export type ChipColorKey =
  | 'emerald'
  | 'sky'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'indigo'
  | 'orange'
  | 'teal'
  | 'fuchsia'

const CHIP_PALETTES: Record<ChipColorKey, { idle: string; active: string; badgeIdle: string }> = {
  emerald: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-emerald-800 dark:text-emerald-200 border-white/90 dark:border-emerald-800/50 hover:bg-emerald-50/90 shadow-2xs',
    active: 'bg-emerald-800 text-white dt-keep-color border-emerald-800 shadow-sm shadow-emerald-800/25',
    badgeIdle: 'bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200',
  },
  sky: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-sky-800 dark:text-sky-200 border-white/90 dark:border-sky-800/50 hover:bg-sky-50/90 shadow-2xs',
    active: 'bg-sky-800 text-white dt-keep-color border-sky-800 shadow-sm shadow-sky-800/25',
    badgeIdle: 'bg-sky-100/90 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200',
  },
  amber: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-amber-800 dark:text-amber-200 border-white/90 dark:border-amber-800/50 hover:bg-amber-50/90 shadow-2xs',
    active: 'bg-amber-800 text-white dt-keep-color border-amber-800 shadow-sm shadow-amber-800/25',
    badgeIdle: 'bg-amber-100/90 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200',
  },
  rose: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-rose-800 dark:text-rose-200 border-white/90 dark:border-rose-800/50 hover:bg-rose-50/90 shadow-2xs',
    active: 'bg-rose-700 text-white dt-keep-color border-rose-700 shadow-sm shadow-rose-700/25',
    badgeIdle: 'bg-rose-100/90 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200',
  },
  violet: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-violet-800 dark:text-violet-200 border-white/90 dark:border-violet-800/50 hover:bg-violet-50/90 shadow-2xs',
    active: 'bg-violet-700 text-white dt-keep-color border-violet-700 shadow-sm shadow-violet-700/25',
    badgeIdle: 'bg-violet-100/90 dark:bg-violet-900/60 text-violet-800 dark:text-violet-200',
  },
  cyan: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-cyan-800 dark:text-cyan-200 border-white/90 dark:border-cyan-800/50 hover:bg-cyan-50/90 shadow-2xs',
    active: 'bg-cyan-800 text-white dt-keep-color border-cyan-800 shadow-sm shadow-cyan-800/25',
    badgeIdle: 'bg-cyan-100/90 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-200',
  },
  indigo: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-indigo-800 dark:text-indigo-200 border-white/90 dark:border-indigo-800/50 hover:bg-indigo-50/90 shadow-2xs',
    active: 'bg-indigo-700 text-white dt-keep-color border-indigo-700 shadow-sm shadow-indigo-700/25',
    badgeIdle: 'bg-indigo-100/90 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200',
  },
  orange: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-orange-800 dark:text-orange-200 border-white/90 dark:border-orange-800/50 hover:bg-orange-50/90 shadow-2xs',
    active: 'bg-orange-800 text-white dt-keep-color border-orange-800 shadow-sm shadow-orange-800/25',
    badgeIdle: 'bg-orange-100/90 dark:bg-orange-900/60 text-orange-800 dark:text-orange-200',
  },
  teal: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-teal-800 dark:text-teal-200 border-white/90 dark:border-teal-800/50 hover:bg-teal-50/90 shadow-2xs',
    active: 'bg-teal-700 text-white dt-keep-color border-teal-700 shadow-sm shadow-teal-700/25',
    badgeIdle: 'bg-teal-100/90 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200',
  },
  fuchsia: {
    idle: 'bg-white/80 dark:bg-slate-800/80 text-fuchsia-800 dark:text-fuchsia-200 border-white/90 dark:border-fuchsia-800/50 hover:bg-fuchsia-50/90 shadow-2xs',
    active: 'bg-fuchsia-700 text-white dt-keep-color border-fuchsia-700 shadow-sm shadow-fuchsia-700/25',
    badgeIdle: 'bg-fuchsia-100/90 dark:bg-fuchsia-900/60 text-fuchsia-800 dark:text-fuchsia-200',
  },
}

const ORDERED_COLORS: ChipColorKey[] = [
  'indigo',
  'emerald',
  'sky',
  'amber',
  'rose',
  'violet',
  'cyan',
  'orange',
  'teal',
  'fuchsia',
]

export function getChipPalette(color?: ChipColorKey, index = 0) {
  const key = color || ORDERED_COLORS[index % ORDERED_COLORS.length]
  return CHIP_PALETTES[key]
}

export interface EnterpriseChipItem {
  key: string
  label: string
  count?: string | number
  icon?: React.ReactNode
  color?: ChipColorKey
}

interface EnterpriseChipToolbarProps {
  chips: EnterpriseChipItem[]
  activeKey: string
  onSelect: (key: string) => void
  searchQuery?: string
  onSearchChange?: (val: string) => void
  searchPlaceholder?: string
  searchAriaLabel?: string
  showSearch?: boolean
  onToggleSearch?: () => void
  viewMode?: 'grid' | 'table'
  onViewModeChange?: (mode: 'grid' | 'table') => void
  showFilters?: boolean
  onToggleFilters?: () => void
  extraEnd?: React.ReactNode
  /** Offset into ORDERED_COLORS so each module gets a distinct starting palette */
  paletteOffset?: number
  /** Collapse Search + ViewMode + Filter into one compact icon button with a vertical dropdown panel */
  compactControlsMenu?: boolean
  /** Count of active search/filter criteria shown as a badge on the compact trigger icon */
  activeFilterCount?: number
  /** Optional advanced filter controls rendered inside the vertical dropdown panel */
  filterContent?: React.ReactNode
}

export const EnterpriseChipToolbar: React.FC<EnterpriseChipToolbarProps> = ({
  chips,
  activeKey,
  onSelect,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'جستجو...',
  searchAriaLabel = 'جستجو',
  showSearch = false,
  onToggleSearch,
  viewMode,
  onViewModeChange,
  showFilters,
  onToggleFilters,
  extraEnd,
  paletteOffset = 0,
  compactControlsMenu = true,
  activeFilterCount = 0,
  filterContent,
}) => {
  const [controlsMenuOpen, setControlsMenuOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const searchOpen = showSearch || Boolean(searchQuery)

  useEffect(() => {
    if (!controlsMenuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setControlsMenuOpen(false)
    }
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setControlsMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onPointerDown)
    }
  }, [controlsMenuOpen])

  const hasAnyControls = Boolean(
    onSearchChange ||
      onToggleSearch ||
      (viewMode && onViewModeChange) ||
      filterContent ||
      onToggleFilters,
  )
  const effectiveActiveCount =
    activeFilterCount || (searchQuery ? 1 : 0) + (showFilters ? 1 : 0)

  return (
    <div ref={containerRef} className="glass-card px-2.5 py-2 space-y-2 w-full relative">
      <div className="flex items-center gap-1.5 w-full">
        {/* Compact Unified Vertical Dropdown Trigger OR Legacy Inline Controls */}
        {compactControlsMenu ? (
          hasAnyControls ? (
            <div className="shrink-0">
              <button
                type="button"
                data-testid="unified-chip-controls-trigger"
                onClick={() => setControlsMenuOpen((prev) => !prev)}
                aria-label="جستجو، فیلتر و نمای نمایش"
                aria-expanded={controlsMenuOpen}
                title="جستجو، فیلتر و نمای نمایش"
                className={`relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center border transition-all press-scale cursor-pointer touch-manipulation ${
                  controlsMenuOpen || effectiveActiveCount > 0
                    ? 'bg-teal-700 text-white dt-keep-color border-teal-700 shadow-sm'
                    : 'bg-white/85 dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-white/90 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 shadow-2xs'
                }`}
              >
                <SlidersHorizontal size={15} strokeWidth={2.2} />
                {effectiveActiveCount > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white dt-keep-color text-[10px] font-black flex items-center justify-center border border-white dark:border-slate-900">
                    {effectiveActiveCount}
                  </span>
                )}
              </button>
            </div>
          ) : null
        ) : (
        <div className="flex items-center gap-1 shrink-0">
          {onToggleSearch && (
            <button
              type="button"
              onClick={onToggleSearch}
              aria-label="جستجو"
              aria-expanded={searchOpen}
              title="جستجو"
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale cursor-pointer touch-manipulation ${
                searchOpen
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                  : 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 hover:bg-sky-100'
              }`}
            >
              <Search size={16} />
            </button>
          )}

          {viewMode && onViewModeChange && (
            <div className="flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label="نمای کارتی"
                title="نمای کارتی"
                className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('table')}
                aria-label="نمای جدولی"
                title="نمای جدولی"
                className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center transition-all press-scale cursor-pointer touch-manipulation ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                <List size={16} />
              </button>
            </div>
          )}

          {onToggleFilters && (
            <button
              type="button"
              onClick={onToggleFilters}
              aria-label="فیلتر"
              aria-expanded={showFilters}
              title="فیلتر پیشرفته"
              className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center border transition-all press-scale cursor-pointer touch-manipulation ${
                showFilters
                  ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                  : 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800 hover:bg-violet-100'
              }`}
            >
              <Filter size={16} />
            </button>
          )}
        </div>
        )}

        {/* Scrollable Non-Repeating Colorful Chip Rail */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0">
          {chips.map((chip, idx) => {
            const palette = getChipPalette(chip.color, idx + paletteOffset)
            const isActive = activeKey === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onSelect(chip.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] rounded-full text-[11.5px] font-bold border shrink-0 press-scale transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
                  isActive ? palette.active : palette.idle
                }`}
              >
                {chip.icon}
                <span className={isActive ? 'text-white dt-keep-color' : ''}>{chip.label}</span>
                {chip.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                      isActive ? 'bg-white/25 text-white dt-keep-color' : palette.badgeIdle
                    }`}
                  >
                    {chip.count}
                  </span>
                )}
              </button>
            )
          })}
          {extraEnd}
        </div>
      </div>

      {/* Unified Vertical Dropdown Panel (Search + View Mode + Filters) */}
      {compactControlsMenu && hasAnyControls && controlsMenuOpen && (
        <div
          data-testid="unified-chip-controls-panel"
          className="glass-card p-3.5 sm:p-4 shadow-xl space-y-3.5 animate-in fade-in slide-in-from-top-1 duration-150 z-30"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <SlidersHorizontal size={14} className="text-teal-600 dark:text-teal-400" />
              جستجو، فیلتر و حالت نمایش
            </span>
            <button
              type="button"
              onClick={() => setControlsMenuOpen(false)}
              aria-label="بستن پنل فیلتر"
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer touch-manipulation"
            >
              <X size={15} />
            </button>
          </div>

          {onSearchChange && (
            <div className="relative w-full">
              <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchAriaLabel}
                className="w-full pr-10 pl-10 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="پاک کردن جستجو"
                  className="absolute left-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer touch-manipulation"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          )}

          {viewMode && onViewModeChange && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">مدل نمایش</p>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => onViewModeChange('grid')}
                  aria-label="نمای کارتی"
                  className={`min-h-[44px] rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <LayoutGrid size={15} />
                  <span>نمای کارتی</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange('table')}
                  aria-label="نمای جدولی"
                  className={`min-h-[44px] rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <List size={15} />
                  <span>نمای جدولی</span>
                </button>
              </div>
            </div>
          )}

          {filterContent && (
            <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              {filterContent}
            </div>
          )}

          {!filterContent && onToggleFilters && (
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onToggleFilters()
                  setControlsMenuOpen(false)
                }}
                aria-expanded={showFilters}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-xs font-bold border transition-all cursor-pointer ${
                  showFilters
                    ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                    : 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800 hover:bg-violet-100'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Filter size={15} />
                  <span>{showFilters ? 'بستن فیلترهای پیشرفته' : 'باز کردن فیلترهای پیشرفته'}</span>
                </span>
                <span className="text-[11px] opacity-85">{showFilters ? 'فعال' : 'نمایش'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Collapsible 16px Search Input (Legacy mode only) */}
      {!compactControlsMenu && onSearchChange && (
        <div className={`relative w-full ${searchOpen ? 'block' : 'hidden sm:block'}`}>
          <Search size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchAriaLabel}
            className="w-full pr-10 pl-10 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base sm:text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="پاک کردن جستجو"
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center absolute left-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
