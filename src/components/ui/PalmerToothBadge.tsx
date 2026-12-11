import React from 'react'
import { palmerSymbol, toothLabel, toothQuadrantOf } from '../../lib/toothLabel'
import { toPersianDigits } from '../../lib/persianDate'

interface PalmerToothBadgeProps {
  value?: string | number | null
  prefix?: string
  className?: string
  fallback?: string
}

const QUADRANT_BORDER: Record<'UR' | 'UL' | 'LR' | 'LL', string> = {
  // Upper Right (بالا راست): occlusal line below, midline right -> ┘
  UR: 'border-b-[1.5px] border-r-[1.5px] pr-1 pb-0.5 pl-0.5',
  // Upper Left (بالا چپ): occlusal line below, midline left -> └
  UL: 'border-b-[1.5px] border-l-[1.5px] pl-1 pb-0.5 pr-0.5',
  // Lower Right (پایین راست): occlusal line above, midline right -> ┐
  LR: 'border-t-[1.5px] border-r-[1.5px] pr-1 pt-0.5 pl-0.5',
  // Lower Left (پایین چپ): occlusal line above, midline left -> ┌
  LL: 'border-t-[1.5px] border-l-[1.5px] pl-1 pt-0.5 pr-0.5',
}

/**
 * Renders an FDI tooth number inside an explicit CSS Palmer L-bracket
 * so RTL text direction never reverses or detaches the quadrant line.
 */
export const PalmerToothBadge: React.FC<PalmerToothBadgeProps> = ({
  value,
  prefix,
  className = '',
  fallback = '—',
}) => {
  if (value === null || value === undefined || String(value).trim() === '') {
    return <span className={className}>{fallback}</span>
  }

  const quadrant = toothQuadrantOf(value)
  if (!quadrant) {
    return (
      <span className={`inline-flex items-center gap-1 ${className}`}>
        {prefix && <span>{prefix}</span>}
        <span>{toothLabel(value)}</span>
      </span>
    )
  }

  const fdi = typeof value === 'number' ? value : Number(String(value).trim())
  const symbol = toPersianDigits(palmerSymbol(fdi))

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {prefix && <span>{prefix}</span>}
      <span
        dir="ltr"
        className={`inline-flex items-center justify-center min-w-[16px] h-[18px] leading-none font-black border-current ${QUADRANT_BORDER[quadrant]}`}
      >
        {symbol}
      </span>
    </span>
  )
}
