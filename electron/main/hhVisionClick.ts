import type { Page } from 'playwright'
import { getApiBaseMain } from './apiBase'
import { withHhUserInputUnlocked } from './hhUserInputLock'

function visionEnabled(): boolean {
  return process.env.JOBBOT_HH_VISION !== '0'
}

export function visionFirst(): boolean {
  return process.env.JOBBOT_HH_VISION_FIRST === '1'
}

/**
 * Har bir muhim bosqichda avval skrinshot + vision, keyin DOM zaxirasi.
 * `JOBBOT_HH_VISION_PRIMARY=1` — «eng zo‘r» rejim (API + vision model talab qilinadi).
 */
export function visionPrimary(): boolean {
  return process.env.JOBBOT_HH_VISION_PRIMARY === '1'
}

/** Rezyume to‘ldirishda skrinshot–AI tsikli (JOBBOT_HH_RESUME_VISION_AGENT=0 bo‘lsa o‘chadi). */
export function hhResumeVisionAgentEnabled(): boolean {
  if (!visionEnabled()) return false
  return process.env.JOBBOT_HH_RESUME_VISION_AGENT !== '0'
}

/**
 * Skrinshot yuboradi; server (vision model) bosish nuqtasini (0–1) qaytaradi.
 */
export async function hhVisionClick(
  page: Page,
  instruction: string,
): Promise<boolean> {
  if (!visionEnabled()) return false
  try {
    const vp = page.viewportSize()
    if (!vp || vp.width < 100 || vp.height < 100) return false

    const buf = await page.screenshot({
      type: 'png',
      animations: 'disabled',
    })
    const imageBase64 = buf.toString('base64')

    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/hh-vision-click`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64,
        instruction,
        viewportWidth: vp.width,
        viewportHeight: vp.height,
      }),
    })
    if (!r.ok) return false

    const data = (await r.json()) as {
      nx?: number | null
      ny?: number | null
      confidence?: number
    }
    if (data.nx == null || data.ny == null) return false
    if (typeof data.nx !== 'number' || typeof data.ny !== 'number') return false
    if (data.confidence != null && data.confidence < 0.32) return false

    const nx = Math.min(1, Math.max(0, data.nx))
    const ny = Math.min(1, Math.max(0, data.ny))
    const x = Math.round(nx * vp.width)
    const y = Math.round(ny * vp.height)

    await withHhUserInputUnlocked(page, async () => {
      await page.mouse.click(x, y)
      await page.waitForTimeout(900)
    })
    return true
  } catch {
    return false
  }
}
