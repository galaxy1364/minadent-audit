/** Keep sticky content below the actual responsive header without observer loops. */
export function observeHeaderHeight(header: HTMLElement): () => void {
  let frame: number | null = null
  let lastHeight = -1
  let disposed = false
  const measure = () => {
    frame = null
    if (disposed) return
    const height = header.getBoundingClientRect().height
    if (height === lastHeight) return
    lastHeight = height
    document.documentElement.style.setProperty('--app-header-measured-h', `${height}px`)
  }
  const schedule = () => {
    if (!disposed && frame === null) frame = requestAnimationFrame(measure)
  }
  measure()
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
  observer?.observe(header)
  window.addEventListener('resize', schedule)
  return () => {
    disposed = true
    observer?.disconnect()
    window.removeEventListener('resize', schedule)
    if (frame !== null) cancelAnimationFrame(frame)
    document.documentElement.style.removeProperty('--app-header-measured-h')
  }
}
