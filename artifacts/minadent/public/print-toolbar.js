// Served from our origin so print controls work with the deployment CSP.
document.querySelector('[data-action="back"]')?.addEventListener('click', () => {
  window.close()
  setTimeout(() => {
    if (window.closed) return
    if (window.history.length > 1) window.history.back()
    else {
      const hint = document.getElementById('mnd-hint')
      if (hint) hint.style.display = 'block'
    }
  }, 150)
})
document.querySelector('[data-action="print"]')?.addEventListener('click', () => window.print())
document.querySelector('[data-action="share"]')?.addEventListener('click', async (event) => {
  const button = event.currentTarget
  const text = button.dataset.shareText || ''
  const title = button.dataset.shareTitle || ''
  try {
    if (navigator.share) await navigator.share({ title, text })
    else if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      button.textContent = 'کپی شد ✓'
    } else button.textContent = 'اشتراک‌گذاری در این مرورگر در دسترس نیست'
  } catch (error) {
    if (error?.name !== 'AbortError') button.textContent = 'ارسال انجام نشد؛ دوباره تلاش کنید'
  }
})

document.documentElement.dataset.printControls = 'ready'
