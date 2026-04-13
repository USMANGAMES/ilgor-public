import { chromium, type Page } from 'playwright'

async function dismissCookies(page: Page): Promise<void> {
  const names = [/Принять|Согласен|OK|Хорошо|Принимаю/i]
  for (const re of names) {
    const b = page.getByRole('button', { name: re })
    if (await b.first().isVisible({ timeout: 1200 }).catch(() => false)) {
      await b.first().click().catch(() => {})
      await page.waitForTimeout(400)
      return
    }
  }
}

/**
 * hh.ru akkauntiga kirishni tekshiradi (headless). Captcha yoki qo‘shimcha tasdiq bo‘lsa muvaffaqiyatsiz qaytadi.
 */
export async function verifyHhLogin(
  login: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  const L = login.trim()
  if (!L || !password) {
    return { ok: false, error: 'Login va parol kerak' }
  }

  const browser = await chromium.launch({ headless: true })
  try {
    const context = await browser.newContext({
      locale: 'ru-RU',
      viewport: { width: 1280, height: 900 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    })
    const page = await context.newPage()

    await page.goto('https://hh.ru/account/login?backurl=%2F', {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })
    await page.waitForTimeout(2000)
    await dismissCookies(page)

    const loginSelectors = [
      page.locator('input[data-qa="login-input-login"]'),
      page.locator('input[name="login"]'),
      page.locator('input[type="email"]'),
      page.locator('input[inputmode="email"]'),
      page.getByRole('textbox').first(),
    ]

    let loginFilled = false
    for (const loc of loginSelectors) {
      const el = loc.first()
      if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
        const tag = await el.evaluate((n) => (n as HTMLInputElement).type).catch(() => '')
        if (tag === 'password') continue
        await el.click({ timeout: 3000 }).catch(() => {})
        await el.fill(L, { timeout: 12_000 })
        loginFilled = true
        break
      }
    }

    if (!loginFilled) {
      return {
        ok: false,
        error:
          'hh.ru kirish formasi topilmadi. Sayt tuzilmasi o‘zgargan bo‘lishi mumkin — brauzerda qoʻlda tekshiring.',
      }
    }

    let pwd = page.locator('input[type="password"]').first()
    if (!(await pwd.isVisible({ timeout: 5000 }).catch(() => false))) {
      const next = page.getByRole('button', {
        name: /Продолжить|Далее|Войти|Вход|Continue|Next/i,
      })
      await next.first().click({ timeout: 12_000 }).catch(() => {})
      await page.waitForTimeout(2000)
      pwd = page.locator('input[type="password"]').first()
    }

    if (!(await pwd.isVisible({ timeout: 10_000 }).catch(() => false))) {
      return {
        ok: false,
        error:
          'Parol maydoni chiqmadi (telefon kodi bosqichi yoki captcha). hh.ru ni brauzerda ochib yakunlang.',
      }
    }

    await pwd.fill(password, { timeout: 12_000 })

    const submit = page.getByRole('button', {
      name: /Войти|Вход|Продолжить|Войти в аккаунт/i,
    })
    await submit.first().click({ timeout: 15_000 }).catch(() => {})

    await page.waitForTimeout(4000)
    await page.waitForLoadState('networkidle', { timeout: 25_000 }).catch(() => {})

    const url = page.url()
    const text = (await page.locator('body').innerText().catch(() => '')) || ''

    if (/капча|captcha/i.test(text)) {
      return {
        ok: false,
        error: 'Captcha chiqdi — hh.ru ni oddiy brauzerda ochib kirishni yakunlang, keyin qayta «Tekshirish».',
      }
    }

    if (
      /неверн|неверный|wrong password|invalid|не найден|ошибк/i.test(text) &&
      (url.includes('/login') || url.includes('/account/login'))
    ) {
      return { ok: false, error: 'Login yoki parol noto‘g‘ri.' }
    }

    const successHint =
      (await page
        .locator(
          'a[href*="/applicant"], a[href*="/profile"], [data-qa="mainmenu_myResumes"]',
        )
        .first()
        .isVisible({ timeout: 6000 })
        .catch(() => false)) ||
      (!url.includes('/account/login') &&
        !url.includes('/auth') &&
        (url.includes('hh.ru') || url.includes('hh.kz')))

    if (successHint) {
      return { ok: true }
    }

    if (url.includes('/account/login') || url.includes('/oauth')) {
      return {
        ok: false,
        error:
          'Kirish yakunlanmadi (2FA, SMS yoki qo‘shimcha tasdiq). Brauzerda hh.ru da bir marta kiring, keyin qayta urinib ko‘ring.',
      }
    }

    return { ok: true }
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    }
  } finally {
    await browser.close().catch(() => {})
  }
}
