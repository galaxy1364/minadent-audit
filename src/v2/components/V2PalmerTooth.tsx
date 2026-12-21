import React from 'react'
import { toPersianDigits } from '../../lib/persianDate'

export type PalmerQuadrant = 'UR' | 'UL' | 'LR' | 'LL'

export interface ParsedPalmer {
  quadrant: PalmerQuadrant
  digit: string
}

/**
 * Parses either FDI (11-48) or Palmer shorthand (UR6 / UL1 / LR4 / LL2)
 * into a canonical Palmer quadrant + tooth digit (1-8).
 */
export function parseToothToPalmer(raw: string | number | null | undefined): ParsedPalmer | null {
  if (raw == null) return null
  const s = String(raw)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim()
    .toUpperCase()
  if (!s) return null

  const palmerMatch = s.match(/^(UR|UL|LR|LL)\s*([1-8])$/)
  if (palmerMatch) {
    return {
      quadrant: palmerMatch[1] as PalmerQuadrant,
      digit: palmerMatch[2],
    }
  }

  const fdiMatch = s.match(/^([1-4])([1-8])$/)
  if (fdiMatch) {
    const qMap: Record<string, PalmerQuadrant> = {
      '1': 'UR',
      '2': 'UL',
      '3': 'LL',
      '4': 'LR',
    }
    return {
      quadrant: qMap[fdiMatch[1]],
      digit: fdiMatch[2],
    }
  }

  return null
}

/**
 * Standard Palmer L-shape bracket with the tooth digit tucked cleanly inside.
 * Border styling strictly follows dental quadrant geometry (from the dentist's view):
 * - UR (Upper Right): bottom + right border (┘)
 * - UL (Upper Left):  bottom + left border  (└)
 * - LR (Lower Right): top + right border    (┐)
 * - LL (Lower Left):  top + left border     (┌)
 */
export function V2PalmerTooth({
  tooth,
  className = '',
}: {
  tooth: string | number | null | undefined
  className?: string
}) {
  const parsed = parseToothToPalmer(tooth)
  if (!parsed) {
    if (!tooth) return null
    return (
      <span className={`text-xs font-bold text-slate-700 tabular-nums ${className}`}>
        دندان {toPersianDigits(String(tooth))}
      </span>
    )
  }

  const borderCls: Record<PalmerQuadrant, string> = {
    UR: 'border-b-2 border-r-2 rounded-br-[3px]',
    UL: 'border-b-2 border-l-2 rounded-bl-[3px]',
    LR: 'border-t-2 border-r-2 rounded-tr-[3px]',
    LL: 'border-t-2 border-l-2 rounded-tl-[3px]',
  }

  return (
    <span
      dir="ltr"
      data-testid="v2-palmer-tooth"
      data-quadrant={parsed.quadrant}
      title={`${parsed.quadrant}${parsed.digit}`}
      className={`inline-flex items-center justify-center min-w-[24px] h-[24px] px-1 border-teal-700 text-teal-900 font-black text-sm leading-none tabular-nums ${borderCls[parsed.quadrant]} ${className}`}
    >
      {toPersianDigits(parsed.digit)}
    </span>
  )
}
