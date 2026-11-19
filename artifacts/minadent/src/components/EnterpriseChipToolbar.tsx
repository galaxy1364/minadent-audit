import React from 'react'
import { Filter, LayoutGrid, List, Search, X } from 'lucide-react'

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
    idle: 'bg-emerald-50/90 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100',
    active: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    badgeIdle: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200',
  },
  sky: {
    idle: 'bg-sky-50/90 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 border-sky-200/80 dark:border-sky-800/60 hover:bg-sky-100',
    active: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    badgeIdle: 'bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200',
  },
  amber: {
    idle: 'bg-amber-50/90 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200/80 dark:border-amber-800/60 hover:bg-amber-100',
    active: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    badgeIdle: 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200',
  },
  rose: {
    idle: 'bg-rose-50/90 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200/80 dark:border-rose-800/60 hover:bg-rose-100',
    active: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    badgeIdle: 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200',
  },
  violet: {
    idle: 'bg-violet-50/90 dark:bg-violet-950/40 text-violet-800 dark:text-violet-200 border-violet-200/80 dark:border-violet-800/60 hover:bg-violet-100',
    active: 'bg-violet-600 text-white border-violet-600 shadow-sm',
    badgeIdle: 'bg-violet-100 dark:bg-violet-900/60 text-violet-800 dark:text-violet-200',
  },
  cyan: {
    idle: 'bg-cyan-50/90 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-200 border-cyan-200/80 dark:border-cyan-800/60 hover:bg-cyan-100',
    active: 'bg-cyan-600 text-white border-cyan-600 shadow-sm',
    badgeIdle: 'bg-cyan-100 dark:bg-cyan-900/60 text-cyan-800 dark:text-cyan-200',
  },
  indigo: {
    idle: 'bg-indigo-50/90 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-800/60 hover:bg-indigo-100',
    active: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
    badgeIdle: 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200',
  },
  orange: {
    idle: 'bg-orange-50/90 dark:bg-orange-950/40 text-orange-800 dark:text-orange-200 border-orange-200/80 dark:border-orange-800/60 hover:bg-orange-100',
    active: 'bg-orange-600 text-white border-orange-600 shadow-sm',
    badgeIdle: 'bg-orange-100 dark:bg-orange-900/60 text-orange-800 dark:text-orange-200',
  },
  teal: {
    idle: 'bg-teal-50/90 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 border-teal-200/80 dark:border-teal-800/60 hover:bg-teal-100',
    active: 'bg-teal-600 text-white border-teal-600 shadow-sm',
    badgeIdle: 'bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-200',
  },
  fuchsia: {
    idle: 'bg-fuchsia-50/90 dark:bg-fuchsia-950/40 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-200/80 dark:border-fuchsia-800/60 hover:bg-fuchsia-100',
    active: 'bg-fuchsia-600 text-white border-fuchsia-600 shadow-sm',
    badgeIdle: 'bg-fuchsia-100 dark:bg-fuchsia-900/60 text-fuchsia-800 dark:text-fuchsia-200',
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
}) => {
  const searchOpen = showSearch || Boolean(searchQuery)

  return (
    <div className="space-y-2 w-full">
      <div className="flex items-center gap-1.5 w-full">
        {/* Inline Compact Controls: Search + ViewMode + Filter (pinned at start for instant 1-tap access) */}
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
                className={`flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold border shrink-0 press-scale transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
                  isActive ? palette.active : palette.idle
                }`}
              >
                {chip.icon}
                <span>{chip.label}</span>
                {chip.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-2xs font-black ${
                      isActive ? 'bg-white/25 text-white' : palette.badgeIdle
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

      {/* Collapsible 16px Search Input (Always in DOM for instant search/test accessibility, hidden on mobile until toggled) */}
      {onSearchChange && (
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
