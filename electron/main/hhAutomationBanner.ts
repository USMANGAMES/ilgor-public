import type { Page } from 'playwright'

const BANNER_ID = 'jobhunter-ai-automation-banner'

/**
 * hh.ru varag‘ida foydalanuvchini AI boshqarayotgani haqida ogohlantirish.
 * pointer-events: none — Playwright bosishlari ishlayveradi.
 */
export async function ensureHhAutomationBanner(
  page: Page,
  message: string,
): Promise<void> {
  try {
    await page.evaluate(
      ({ id, text }) => {
        const existing = document.getElementById(id)
        if (existing) {
          const t = existing.querySelector('[data-jb-banner-text]')
          if (t) t.textContent = text
          return
        }
        const root = document.createElement('div')
        root.id = id
        root.setAttribute('aria-live', 'polite')
        root.style.cssText = [
          'position:fixed',
          'left:0',
          'right:0',
          'bottom:0',
          'z-index:2147483640',
          'pointer-events:none',
          'font-family:system-ui,-apple-system,sans-serif',
          'font-size:13px',
          'line-height:1.4',
          'padding:10px 16px',
          'background:linear-gradient(90deg,rgba(15,23,42,.92),rgba(29,78,216,.88))',
          'color:#f8fafc',
          'box-shadow:0 -4px 24px rgba(0,0,0,.25)',
          'border-top:1px solid rgba(255,255,255,.2)',
        ].join(';')
        const span = document.createElement('span')
        span.setAttribute('data-jb-banner-text', '')
        span.style.cssText =
          'display:block;text-align:center;font-weight:600;letter-spacing:.02em'
        span.textContent = text
        root.appendChild(span)
        document.body.appendChild(root)
      },
      { id: BANNER_ID, text: message },
    )
  } catch {
    /* sahifa yopilgan bo‘lishi mumkin */
  }
}

export async function removeHhAutomationBanner(page: Page): Promise<void> {
  try {
    await page.evaluate((id) => {
      document.getElementById(id)?.remove()
    }, BANNER_ID)
  } catch {
    /* ignore */
  }
}
