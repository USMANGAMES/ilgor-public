import { chromium } from 'playwright'
import { getApiBaseMain } from './apiBase'

interface ProfileShape {
  fullName?: string
  email?: string
  phone?: string
  headline?: string
  location?: string
  summary?: string
  skills?: string[]
  experience?: Array<{ company?: string; role?: string; summary?: string }>
  education?: Array<{ school?: string; degree?: string }>
}

export async function runDemoRegistration(profileJson: string): Promise<{
  ok: boolean
  error?: string
}> {
  let profile: ProfileShape
  try {
    profile = JSON.parse(profileJson) as ProfileShape
  } catch {
    return { ok: false, error: 'Profil saqlanmagan yoki noto‘g‘ri format' }
  }

  const base = getApiBaseMain()
  const url = `${base}/demo/register.html`
  const browser = await chromium.launch({ headless: false })
  try {
    const page = await browser.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })

    await page.fill('#jb-fullName', String(profile.fullName ?? ''))
    await page.fill('#jb-email', String(profile.email ?? ''))
    await page.fill('#jb-phone', String(profile.phone ?? ''))
    await page.fill('#jb-headline', String(profile.headline ?? ''))
    await page.fill('#jb-city', String(profile.location ?? ''))
    await page.fill(
      '#jb-skills',
      Array.isArray(profile.skills) ? profile.skills.join(', ') : '',
    )
    await page.fill('#jb-summary', String(profile.summary ?? ''))

    const exp0 = profile.experience?.[0]
    await page.fill('#jb-exp-company', String(exp0?.company ?? ''))
    await page.fill('#jb-exp-role', String(exp0?.role ?? ''))
    await page.fill('#jb-exp-summary', String(exp0?.summary ?? ''))

    const edu0 = profile.education?.[0]
    await page.fill('#jb-edu-school', String(edu0?.school ?? ''))
    await page.fill('#jb-edu-degree', String(edu0?.degree ?? ''))

    await page.click('#jb-submit')
    await page.waitForSelector('#jb-success.show', { timeout: 15_000 })
    return { ok: true }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Brauzer xatosi'
    return { ok: false, error: msg }
  } finally {
    await browser.close()
  }
}
