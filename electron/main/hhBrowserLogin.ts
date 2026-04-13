import path from 'node:path'
import { app } from 'electron'
import { chromium, type BrowserContext, type Page } from 'playwright'

const HH_PROFILE_DIR = () =>
  path.join(app.getPath('userData'), 'jobbot-hh-chrome')

let activeContext: BrowserContext | null = null

export function getActiveHhContext(): BrowserContext | null {
  return activeContext
}

export async function peekHhSession(): Promise<{
  connected: boolean
  note: string
  pageUrl?: string
}> {
  if (!activeContext) {
    return {
      connected: false,
      note: 'Brauzer sessiyasi ochilmagan. hh.ru ga kirish tugmasini bosing.',
    }
  }

  try {
    const pages = activeContext.pages()
    const page = pages.find((p) => p.url().includes('hh.ru')) ?? pages[0] ?? null
    if (!page) {
      return {
        connected: false,
        note: 'Brauzer oynasi topilmadi. hh.ru sessiyasini qayta oching.',
      }
    }

    const url = page.url()
    if (isLoggedIn(url)) {
      return {
        connected: true,
        note: 'hh.ru sessiyasi tayyor.',
        pageUrl: url,
      }
    }

    return {
      connected: false,
      note: 'hh.ru login yakunlanmagan yoki sessiya chiqib ketgan.',
      pageUrl: url,
    }
  } catch {
    activeContext = null
    return {
      connected: false,
      note: 'Brauzer sessiyasi uzildi. hh.ru ga qayta kiring.',
    }
  }
}

async function tryLaunch(
  channel?: 'chrome',
  chromiumSandbox = true,
): Promise<BrowserContext> {
  return chromium.launchPersistentContext(HH_PROFILE_DIR(), {
    headless: false,
    ...(channel ? { channel } : {}),
    chromiumSandbox,
    // "Chrome is being controlled by automated test software" bannerini kamaytirish.
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-infobars',
    ],
    viewport: { width: 1320, height: 900 },
    locale: 'ru-RU',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  })
}

async function launchBestEffort(): Promise<BrowserContext> {
  const attempts: Array<{ channel?: 'chrome'; chromiumSandbox: boolean }> = [
    { channel: 'chrome', chromiumSandbox: true },
    { channel: 'chrome', chromiumSandbox: false },
    { chromiumSandbox: true },
    { chromiumSandbox: false },
  ]
  let lastError: unknown = null
  for (const attempt of attempts) {
    try {
      return await tryLaunch(attempt.channel, attempt.chromiumSandbox)
    } catch (e) {
      lastError = e
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Browser launch failed')
}

function isLoggedIn(url: string): boolean {
  return (
    url.includes('hh.ru') &&
    !url.includes('/account/login') &&
    !url.includes('/oauth') &&
    !url.includes('/account/signup')
  )
}

async function waitForLogin(page: Page, timeoutMs = 300_000): Promise<boolean> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (isLoggedIn(page.url())) {
      const profile = page
        .locator(
          'a[href*="/applicant"], a[href*="/profile"], [data-qa="mainmenu_myResumes"]',
        )
        .first()
      if (await profile.isVisible({ timeout: 3000 }).catch(() => false)) {
        return true
      }
      if (isLoggedIn(page.url())) return true
    }
    await page.waitForTimeout(2000)
  }
  return false
}

/**
 * Doimiy Chrome profil ochib hh.ru/account/login ga o'tadi.
 * Foydalanuvchi o'zi login, kod, 2FA kiritadi.
 * 5 daqiqa ichida kirish yakunlanishini kuzatadi.
 */
export async function openHhBrowserLogin(): Promise<{
  ok: boolean
  error?: string
  message?: string
}> {
  if (activeContext) {
    try {
      const pages = activeContext.pages()
      if (pages.length > 0) {
        const p = pages[0]
        if (isLoggedIn(p.url())) {
          return {
            ok: true,
            message: 'hh.ru sessiyasi allaqachon ochiq va kirish tasdiqlangan.',
          }
        }
        await p.goto('https://hh.ru/account/login?backurl=%2F', {
          waitUntil: 'domcontentloaded',
          timeout: 60_000,
        })
        const ok = await waitForLogin(p)
        return ok
          ? { ok: true, message: 'hh.ru ga kirish tasdiqlandi.' }
          : { ok: false, error: 'Vaqt tugadi (5 daqiqa). Qaytadan urinib koring.' }
      }
    } catch {
      activeContext = null
    }
  }

  try {
    const ctx = await launchBestEffort()
    activeContext = ctx

    ctx.on('close', () => {
      if (activeContext === ctx) activeContext = null
    })

    const page = ctx.pages()[0] ?? (await ctx.newPage())
    await page.goto('https://hh.ru/account/login?backurl=%2F', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })

    const ok = await waitForLogin(page)
    return ok
      ? { ok: true, message: 'hh.ru ga kirish tasdiqlandi.' }
      : {
          ok: false,
          error: 'Vaqt tugadi (5 daqiqa). Brauzer ochiq qoldi - qayta urinib koring.',
        }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/already running|lock|EBUSY|being used by another/i.test(msg)) {
      return {
        ok: true,
        message: 'hh.ru brauzer allaqachon ochiq - oynani tekshiring.',
      }
    }
    return { ok: false, error: msg }
  }
}

/**
 * Sessiya ochiq va kirish tasdiqlangan bo'lsa, shu kontekstdan sahifa qaytaradi.
 */
export async function getHhPage(): Promise<Page | null> {
  if (!activeContext) return null
  try {
    const pages = activeContext.pages()
    const existing = pages.find((p) => p.url().includes('hh.ru'))
    if (existing && isLoggedIn(existing.url())) return existing
    const page = await activeContext.newPage()
    await page.goto('https://hh.ru/', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    })
    if (isLoggedIn(page.url())) return page
    return null
  } catch {
    return null
  }
}

/**
 * Ilova qayta ochilganda yoki Playwright konteksti yo'qolganda
 * doimiy Chrome profilini qayta ulash.
 */
export async function ensureHhPersistentSession(): Promise<{
  ok: boolean
  error?: string
}> {
  if (activeContext) {
    const ready = await getHhPage()
    if (ready) return { ok: true }
    try {
      const page = activeContext.pages()[0] ?? (await activeContext.newPage())
      await page.goto('https://hh.ru/', {
        waitUntil: 'domcontentloaded',
        timeout: 90_000,
      })
      if (isLoggedIn(page.url())) return { ok: true }
      return {
        ok: false,
        error:
          "hh.ru da kirish aniqlanmadi - brauzer oynasida qayta kiring yoki 'hh.ru ga kirish' ni bosing.",
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      return { ok: false, error: msg }
    }
  }

  try {
    const ctx = await launchBestEffort()
    activeContext = ctx
    ctx.on('close', () => {
      if (activeContext === ctx) activeContext = null
    })
    const page = ctx.pages()[0] ?? (await ctx.newPage())
    await page.goto('https://hh.ru/', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })
    if (isLoggedIn(page.url())) return { ok: true }
    await page.goto('https://hh.ru/account/login?backurl=%2F', {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    })
    return {
      ok: false,
      error:
        "Sessiya yangilandi - ochilgan brauzerda hh.ru ga login qiling, keyin 'Vakansiya qidirish' ni bosing.",
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (/already running|lock|EBUSY|being used by another/i.test(msg)) {
      return {
        ok: false,
        error:
          "Chrome profil boshqa dastur tomonidan band. Job Hunter Global brauzer oynasini yoping yoki boshqa Chrome nusxasini to'xtating.",
      }
    }
    return { ok: false, error: msg }
  }
}
