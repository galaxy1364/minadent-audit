/**
 * operatoryHotkeys.ts — Chairside Keyboard Fast Navigation Engine
 *
 * Implements WCAG 2.2 AA Keyboard Operability & Dental Operatory Ergonomics:
 * Allows clinicians and assistants wearing surgical gloves to perform rapid clinic actions
 * directly via keyboard hotkeys without requiring mouse precision.
 */

export type OperatoryAction =
  | 'search_patient' // F2 or Alt+P
  | 'new_appointment' // F3 or Alt+N
  | 'new_treatment' // F4 or Alt+T
  | 'voice_alerts' // F6 or Alt+V
  | 'call_patient' // F8 or Alt+C
  | 'escape_dismiss' // Escape

export interface HotkeyDefinition {
  key: string
  altKey?: boolean
  ctrlKey?: boolean
  action: OperatoryAction
  description: string
}

export const OPERATORY_HOTKEYS: HotkeyDefinition[] = [
  { key: 'F2', action: 'search_patient', description: 'جستجوی سریع پرونده بیمار' },
  { key: 'p', altKey: true, action: 'search_patient', description: 'جستجوی پرونده بیمار (Alt+P)' },
  { key: 'F3', action: 'new_appointment', description: 'ثبت نوبت جدید' },
  { key: 'n', altKey: true, action: 'new_appointment', description: 'ثبت نوبت جدید (Alt+N)' },
  { key: 'F4', action: 'new_treatment', description: 'ثبت درمان و چارت دندانی' },
  { key: 't', altKey: true, action: 'new_treatment', description: 'ثبت درمان (Alt+T)' },
  { key: 'F6', action: 'voice_alerts', description: 'اعلان صوتی هوشمند سوابق بالینی' },
  { key: 'v', altKey: true, action: 'voice_alerts', description: 'اعلان صوتی سوابق (Alt+V)' },
  { key: 'F8', action: 'call_patient', description: 'فراخوان صوتی بیمار به یونیت' },
  { key: 'c', altKey: true, action: 'call_patient', description: 'فراخوان بیمار (Alt+C)' },
  { key: 'Escape', action: 'escape_dismiss', description: 'بستن پنجره و انصراف' },
]

/**
 * Resolves a keyboard event to an operatory action.
 */
export function resolveOperatoryAction(event: KeyboardEvent): OperatoryAction | null {
  // Ignore inside text input elements unless it's Escape or F-keys
  const target = event.target as HTMLElement | null
  const isTextInput =
    target &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)

  for (const def of OPERATORY_HOTKEYS) {
    if (def.key.toLowerCase() === event.key.toLowerCase()) {
      const matchAlt = def.altKey ? event.altKey : !event.altKey
      const matchCtrl = def.ctrlKey ? (event.ctrlKey || event.metaKey) : !event.ctrlKey && !event.metaKey

      if (matchAlt && matchCtrl) {
        // If typing in input, only F-keys or Escape trigger hotkeys
        if (isTextInput && !def.key.startsWith('F') && def.key !== 'Escape') {
          continue
        }
        return def.action
      }
    }
  }

  return null
}
