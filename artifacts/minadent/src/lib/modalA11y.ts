/**
 * modalA11y.ts — WCAG 2.2 AA Modal Dialog Keyboard Focus & Accessibility Engine
 *
 * Conforms to W3C WAI-ARIA 1.2 Modal Dialog Pattern:
 * 1. Focus Trapping: Tab / Shift+Tab cycling restricted exclusively to focusable elements inside the modal.
 * 2. Escape Key Dismissal: Keyboard-only users can close dialogs instantly with Escape.
 * 3. ARIA Semantics: role="dialog", aria-modal="true", and accessible title references.
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'button:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable]',
].join(', ')

/**
 * Traps Tab key navigation inside the modal container.
 */
export function handleModalKeyNavigation(
  container: HTMLElement | null,
  event: KeyboardEvent,
  onClose?: () => void
): void {
  if (!container) return

  // 1. Escape key dismissal
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    onClose?.()
    return
  }

  // 2. Tab key focus trapping
  if (event.key === 'Tab') {
    const focusable = Array.from(
      container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    ).filter((el) => el.offsetParent !== null && !el.hasAttribute('disabled'))

    if (focusable.length === 0) {
      event.preventDefault()
      return
    }

    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    if (event.shiftKey) {
      // Shift + Tab -> if on first element, wrap around to last
      if (document.activeElement === first) {
        event.preventDefault()
        last.focus()
      }
    } else {
      // Tab -> if on last element, wrap around to first
      if (document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }
}

/**
 * Returns standard WAI-ARIA accessibility attributes for modal wrappers.
 */
export function getModalAriaProps(isOpen: boolean, label?: string) {
  return {
    role: 'dialog' as const,
    'aria-modal': true,
    'aria-hidden': !isOpen,
    'aria-label': label || 'پنجره تعاملی',
  }
}
