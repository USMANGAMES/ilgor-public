import { chromium, type Locator, type Page } from 'playwright'

export interface HhRegisterPayload {
  email: string
  password: string
  profileJson: string
}

async function tryDismissCookie(page: Page): Promise<void> {
  const candidates = [
    page.getByRole('button', { name: /Согласен|Согласна|Хорошо|Принять|OK/i }),
    page.getByRole('button', { name: /Разрешить/i }),
  ]
  for (const loc of candidates) {
    const first = loc.first()
    if (await first.isVisible({ timeout: 1200 }).catch(() => false)) {
      await first.click().catch(() => {})
      await page.waitForTimeout(400)
      return
    }
  }
}

/** «Почта» kanalini bir necha usul bilan tanlash (HH SPA) */
async function clickEmailChannel(page: Page): Promise<void> {
  const tryClick = async (loc: Locator): Promise<boolean> => {
    const el = loc.first()
    if (await el.isVisible({ timeout: 2500 }).catch(() => false)) {
      await el.scrollIntoViewIfNeeded().catch(() => {})
      await el.click({ timeout: 5000, force: true }).catch(() =>
        el.click({ timeout: 5000 }).catch(() => {}),
      )
      await page.waitForTimeout(1500)
      return true
    }
    return false
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const strategies: Locator[] = [
      page.getByRole('tab', { name: /Почта/i }),
      page.getByRole('button', { name: /Почта/i }),
      page.locator('[role="tab"]').filter({ hasText: /^Почта$/i }),
      page.locator('button, a').filter({ hasText: /^Почта$/i }),
      page.getByText('Почта', { exact: true }),
      page
        .locator(
          '[data-qa*="mail"], [data-qa*="email"], [data-qa*="Email"]',
        )
        .first(),
      page.locator('label').filter({ hasText: /Почта/i }),
    ]

    for (const loc of strategies) {
      if (await tryClick(loc)) return
    }

    await page.waitForTimeout(1200)
  }
}

/** Email maydoni turli HH versiyalarida boshqacha bo‘lishi mumkin */
async function findEmailInput(page: Page): Promise<Locator | null> {
  const list: Locator[] = [
    page.locator('input[type="email"]'),
    page.locator('input[autocomplete="email"]'),
    page.locator('input[name="email"]'),
    page.locator('input[name="login"]'),
    page.locator('input[inputmode="email"]'),
    page.locator('[data-qa="account-signup-email"]'),
    page.locator('[data-qa*="signup"][data-qa*="email"]'),
    page.locator('[data-qa*="email"], [data-qa*="Email"]'),
    page.getByPlaceholder(/электронн|эл\.?\s*почт|почт|e-mail|email|mail/i),
    page.getByRole('textbox', { name: /почт|email|mail/i }),
    page.locator('form').locator('input:not([type="hidden"]):not([type="tel"]):not([type="submit"]):not([type="button"])').first(),
    page.locator('main').locator('input:not([type="hidden"]):not([type="tel"])').first(),
  ]

  for (const loc of list) {
    const el = loc.first()
    if (await el.isVisible({ timeout: 4000 }).catch(() => false)) {
      const type = await el.getAttribute('type').catch(() => '')
      if (type === 'tel') continue
      return el
    }
  }
  return null
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { first: '', last: '' }
  if (parts.length === 1) return { first: parts[0], last: '' }
  return { first: parts[0], last: parts.slice(1).join(' ') }
}

/**
 * hh.ru — email orqali ro‘yxatdan o‘tishning dastlabki qadamlari.
 * Kod, SMS yoki Captcha chiqsa foydalanuvchi brauzerda qoʻlda tugatadi.
 */
export async function runHhRegistration(
  input: HhRegisterPayload,
): Promise<{ ok: boolean; error?: string; message?: string }> {
  const email = input.email?.trim()
  const password = input.password?.trim()
  if (!email || !password) {
    return { ok: false, error: 'Email va parol majburiy' }
  }

  let profile: { fullName?: string }
  try {
    profile = JSON.parse(input.profileJson || '{}') as { fullName?: string }
  } catch {
    return { ok: false, error: 'Profil JSON noto‘g‘ri' }
  }
  const { first, last } = splitName(String(profile.fullName || ''))

  const browser = await chromium.launch({ headless: false })
  try {
    const context = await browser.newContext({
      locale: 'ru-RU',
      viewport: { width: 1280, height: 900 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    })
    const page = await context.newPage()

    await page.goto('https://hh.ru/account/signup?backurl=%2F', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })

    await page.waitForLoadState('networkidle', { timeout: 45_000 }).catch(() => {})
    await page.waitForTimeout(2000)
    await tryDismissCookie(page)

    await page
      .getByRole('button', { name: /Дальше/i })
      .first()
      .waitFor({ state: 'visible', timeout: 45_000 })
      .catch(() => {})

    await clickEmailChannel(page)
    await page.waitForTimeout(800)

    let emailInput = await findEmailInput(page)
    if (!emailInput) {
      await clickEmailChannel(page)
      await page.waitForTimeout(1000)
      emailInput = await findEmailInput(page)
    }

    if (!emailInput) {
      throw new Error(
        'Email maydoni topilmadi. Brauzerda «Почта» ni qoʻlda bosing va sahifa yangilanganini tekshiring (HH interfeysi o‘zgargan bo‘lishi mumkin).',
      )
    }

    await emailInput.click({ timeout: 5000 }).catch(() => {})
    await emailInput.fill(email, { timeout: 10_000 })

    const next = page.getByRole('button', { name: /^Дальше$/i })
    await next.first().click({ timeout: 20_000 })
    await page.waitForTimeout(2000)
    await tryDismissCookie(page)

    const pwd = page.locator('input[type="password"]').first()
    if (await pwd.isVisible({ timeout: 18_000 }).catch(() => false)) {
      await pwd.fill(password)
      const pwd2 = page.locator('input[type="password"]').nth(1)
      if (await pwd2.isVisible({ timeout: 2000 }).catch(() => false)) {
        await pwd2.fill(password)
      }
      const go = page
        .getByRole('button', {
          name: /Дальше|Продолжить|Зарегистрироваться|Создать|Готово/i,
        })
        .first()
      await go.click({ timeout: 10_000 }).catch(() => {})
      await page.waitForTimeout(2000)
    }

    if (first) {
      const fi = page
        .getByLabel(/^Имя/i)
        .or(page.getByPlaceholder(/имя/i))
        .or(page.locator('input#firstname, input[name="firstName"]'))
        .first()
      if (await fi.isVisible({ timeout: 6000 }).catch(() => false)) {
        await fi.fill(first)
      }
    }
    if (last) {
      const la = page
        .getByLabel(/^Фамилия/i)
        .or(page.getByPlaceholder(/фамилия/i))
        .or(page.locator('input#lastname, input[name="lastName"]'))
        .first()
      if (await la.isVisible({ timeout: 4000 }).catch(() => false)) {
        await la.fill(last)
      }
    }

    const finalBtn = page
      .getByRole('button', {
        name: /Дальше|Продолжить|Зарегистрироваться|Создать|Готово/i,
      })
      .first()
    if (await finalBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
      await finalBtn.click().catch(() => {})
    }

    return {
      ok: true,
      message:
        'Brauzer ochildi: email va parol kiritildi. Agar SMS, pochta kodi yoki captcha chiqsa — shu oynada qoʻlda tugating. Tugagach oynani yoping.',
    }
  } catch (e) {
    await browser.close().catch(() => {})
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}
