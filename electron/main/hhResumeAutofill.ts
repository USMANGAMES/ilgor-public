/**
 * hhResumeAutofill.ts — JARVIS-LEVEL hh.ru rezyume to'ldiruvchi agent
 * 
 * Strategiya (qatlamli, har biri muvaffaqiyatsiz bo'lsa keyingiga o'tadi):
 * 1. Vision Agent (AI skrinshot ko'rib, qadamlarni rejalaydi)
 * 2. DOM Fall-through (keng selector to'plami + React-controlled fill)
 * 3. Skills — tag-by-tag Enter strategiyasi
 * 4. ContentEditable div uchun alohida fill logic
 * 5. Ko'p usulda "Saqlash" tugmasi izlash
 */

import type { Locator, Page } from 'playwright'
import { ensureHhPersistentSession, getHhPage } from './hhBrowserLogin'
import { getApiBaseMain } from './apiBase'
import { HH_MY_RESUMES_URL } from './hhUrls'
import { withHhSessionLock } from './hhSessionLock'
import { hhResumeVisionAgentEnabled, hhVisionClick } from './hhVisionClick'
import { ensureHhAutomationBanner, removeHhAutomationBanner } from './hhAutomationBanner'
import {
  lockHhUserInput,
  unlockHhUserInput,
  withHhUserInputUnlocked,
} from './hhUserInputLock'

const BANNER_AUTOFILL =
  'Job Hunter Global AI — rezyume to\'ldirilmoqda. Brauzerni bosmang / Do not interact with this tab.'

// ─── TYPES ───────────────────────────────────────────────────────────────────

type AutofillPack = {
  resumeTitleRu: string
  aboutRu: string
  skillsLineRu: string
}

type VisionField = 'resumeTitle' | 'about' | 'skills'

type VisionPlan = {
  action: 'click' | 'press' | 'scroll' | 'done'
  nx: number | null
  ny: number | null
  key: 'Enter' | 'Tab' | 'Escape' | 'Backspace' | null
  scrollDown: number | null
  afterClickTypeField: VisionField | null
  done: boolean
  confidence: number
  rationale?: string
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function buildResumeRoleQuery(profileJson: string, pack: AutofillPack): string {
  try {
    const data = JSON.parse(profileJson) as {
      headline?: string
      skills?: string[]
      experience?: Array<{ role?: string }>
    }
    const headline = (data.headline || '').trim()
    const role = (data.experience?.find((x) => (x.role || '').trim())?.role || '').trim()
    const skill = (Array.isArray(data.skills) ? data.skills.find((x) => (x || '').trim()) : '') || ''
    const raw = [headline, role, skill, pack.resumeTitleRu].find((x) => (x || '').trim()) || ''
    return raw.replace(/\s+/g, ' ').replace(/[|;]+/g, ' ').trim().slice(0, 80)
  } catch {
    return pack.resumeTitleRu.trim().slice(0, 80)
  }
}

async function screenshotPngBase64(page: Page): Promise<string | null> {
  try {
    const buf = await page.screenshot({ type: 'png', animations: 'disabled' })
    return buf.toString('base64')
  } catch {
    return null
  }
}

function filledInOrder(set: Set<VisionField>): VisionField[] {
  return (['resumeTitle', 'about', 'skills'] as VisionField[]).filter((k) => set.has(k))
}

// ─── API CALLS ────────────────────────────────────────────────────────────────

async function fetchAutofillPack(
  profileJson: string,
): Promise<{ ok: true; pack: AutofillPack } | { ok: false; error: string }> {
  try {
    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/hh-resume-autofill-pack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileJson }),
    })
    const raw = await r.text()
    let data: unknown = null
    try { data = raw ? JSON.parse(raw) : null } catch { data = null }
    if (!r.ok) {
      const err = (data && typeof data === 'object' && 'error' in data &&
        typeof (data as { error?: unknown }).error === 'string')
        ? (data as { error: string }).error
        : `Server ${r.status}`
      return { ok: false, error: err }
    }
    const pack = data as AutofillPack
    if (!pack || typeof pack.resumeTitleRu !== 'string' || typeof pack.aboutRu !== 'string') {
      return { ok: false, error: 'Server autofill paketini qaytarmadi.' }
    }
    return { ok: true, pack }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Backend ulanishi yo\'q' }
  }
}

async function fetchVisionPlan(input: {
  imageBase64: string
  pageUrl: string
  stepIndex: number
  maxSteps: number
  filledFields: VisionField[]
  pack: AutofillPack
}): Promise<VisionPlan | null> {
  try {
    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/hh-resume-vision-plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: input.imageBase64,
        pageUrl: input.pageUrl,
        stepIndex: input.stepIndex,
        maxSteps: input.maxSteps,
        filledFields: input.filledFields,
        resumeTitlePreview: input.pack.resumeTitleRu,
        aboutPreview: input.pack.aboutRu,
        skillsPreview: input.pack.skillsLineRu,
      }),
    })
    if (!r.ok) return null
    return (await r.json()) as VisionPlan
  } catch {
    return null
  }
}

// ─── REACT-CONTROLLED FILL ────────────────────────────────────────────────────

/** React/Vue shadow DOM boshqaradigan input uchun native value setter */
async function setReactControlledValue(loc: Locator, value: string): Promise<boolean> {
  const h = await loc.elementHandle({ timeout: 2500 }).catch(() => null)
  if (!h) return false
  try {
    return await h.evaluate((node, v) => {
      const el = node as HTMLInputElement | HTMLTextAreaElement
      if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return false
      const proto = el instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype
      const desc = Object.getOwnPropertyDescriptor(proto, 'value')
      if (desc?.set) desc.set.call(el, v)
      else el.value = v
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
      el.dispatchEvent(new Event('blur', { bubbles: true }))
      return true
    }, value)
  } catch {
    return false
  } finally {
    await h.dispose().catch(() => {})
  }
}

/** ContentEditable div (hh.ru «O sebya» yangi dizayn) uchun to'ldirish */
async function fillContentEditable(page: Page, selector: string, value: string): Promise<boolean> {
  if (!value.trim()) return false
  try {
    const el = page.locator(selector).first()
    if (!(await el.isVisible({ timeout: 1500 }).catch(() => false))) return false
    await withHhUserInputUnlocked(page, async () => {
      await el.scrollIntoViewIfNeeded().catch(() => {})
      await el.click({ timeout: 5000 })
      await page.waitForTimeout(300)
      await page.keyboard.press('Control+A')
      await page.waitForTimeout(100)
      await page.keyboard.press('Backspace')
      await page.waitForTimeout(200)
      // insertText - React state'ni bypass qiladi
      await page.keyboard.insertText(value)
      await page.waitForTimeout(300)
      await el.dispatchEvent('input')
      await el.dispatchEvent('change')
    })
    return true
  } catch {
    return false
  }
}

/** Eng kuchli fill: 5 usulni ketma-ket sinaydi */
async function tryHardFill(loc: Locator, v: string): Promise<boolean> {
  const page = loc.page()
  const val = v.trim()
  if (!val) return false

  return withHhUserInputUnlocked(page, async () => {
    await loc.scrollIntoViewIfNeeded().catch(() => {})
    await loc.click({ timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(200)

    // Usul 1: to'g'ridan-to'g'ri fill
    try {
      await loc.fill('', { timeout: 3000 })
      await loc.fill(val, { timeout: 15_000 })
      const actual = await loc.inputValue().catch(() => null)
      if (actual && actual.trim().length > 0) return true
    } catch { /* keyingisi */ }

    // Usul 2: React native value setter
    if (await setReactControlledValue(loc, val)) return true

    // Usul 3: Ctrl+A + keyboard.insertText
    try {
      await loc.focus({ timeout: 3000 })
      await page.keyboard.press('Control+A')
      await page.keyboard.press('Meta+A')
      await page.keyboard.press('Backspace')
      await page.waitForTimeout(100)
      await page.keyboard.insertText(val)
      return true
    } catch { /* keyingisi */ }

    // Usul 4: type() sekin
    try {
      await loc.focus({ timeout: 3000 })
      await page.keyboard.press('Control+A')
      await page.keyboard.press('Backspace')
      await page.keyboard.type(val, { delay: 6 })
      return true
    } catch { /* keyingisi */ }

    // Usul 5: evaluate to'g'ridan-to'g'ri
    return setReactControlledValue(loc, val)
  })
}

async function safeFill(page: Page, selectors: string[], value: string): Promise<boolean> {
  const v = value.trim()
  if (!v) return false
  for (const sel of selectors) {
    const el = page.locator(sel).first()
    try {
      if (await el.isVisible({ timeout: 1500 }).catch(() => false)) {
        if (await tryHardFill(el, v)) return true
      }
    } catch { /* next selector */ }
  }
  return false
}

// ─── SELECTORS (hh.ru 2024-2025) ──────────────────────────────────────────────

const TITLE_SELECTORS = [
  // Yangi hh.ru dizayni
  '[data-qa="resume-title-input"] input',
  'input[data-qa="resume-title-input"]',
  '[data-qa="resume-block-position"] input',
  '[data-qa="resume-block-title"] input',
  // O'rtacha
  'input[name="title"]',
  'input[name="position"]',
  'input[placeholder*="азван"]',
  'input[placeholder*="Назван"]',
  'input[placeholder*="должност"]',
  'input[placeholder*="Должност"]',
  // Universal
  '[data-qa*="resume-title"] input',
  '[data-qa*="position"] input',
  'div.resume-header input[type="text"]:first-of-type',
]

const ABOUT_SELECTORS = [
  // Yangi hh.ru: contenteditable div
  '[data-qa="resume-block-additional-education"] div[contenteditable="true"]',
  'div[contenteditable="true"][data-qa*="about"]',
  'div[contenteditable="true"][data-qa*="summary"]',
  '[data-qa="resume-about"] div[contenteditable="true"]',
  // Textarea (eski dizayn)
  'textarea[data-qa="resume-about-text"]',
  '[data-qa="resume-about-text"]',
  '[data-qa="resume-about"] textarea',
  'textarea[name="personal_summary"]',
  'textarea[name="personalSummary"]',
  'textarea[name="about"]',
  'textarea[placeholder*="себе"]',
  'textarea[placeholder*="Расскажите о себе"]',
  'textarea[placeholder*="about"]',
  '[data-qa*="about"] textarea',
  // Yangi hh.ru editor
  '[data-qa="resume-block-skills-and-growth"] textarea',
  'div.resume-additional-education textarea',
]

const ABOUT_CONTENTEDITABLE_SELECTORS = [
  'div[contenteditable="true"][data-qa*="about"]',
  'div[contenteditable="true"][data-qa*="summary"]',
  '[data-qa="resume-about"] div[contenteditable="true"]',
  'div[contenteditable="true"][class*="about"]',
  // Magritte editor (2024+ hh.ru)
  '[data-qa="resume-block-skills-and-growth"] div[contenteditable="true"]',
  'div[data-magritte-component*="textarea"][contenteditable="true"]',
]

// ─── SKILLS (tag-by-tag) ──────────────────────────────────────────────────────

/**
 * hh.ru da ko'nikmalar – tag/chip tizimi.
 * Har bir ko'nikma alohida: input → yozish → Enter (yoki dropdown tanlov)
 */
async function fillSkillsTagByTag(page: Page, skillsLine: string): Promise<boolean> {
  if (!skillsLine.trim()) return false

  const skills = skillsLine
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30) // hh.ru limiti

  if (skills.length === 0) return false

  // Ko'nikma input selectorlari
  const inputSelectors = [
    'input[data-qa="skills-input"]',
    '[data-qa="key-skills"] input',
    '[data-qa="resume-block-skills"] input',
    '[data-qa*="skill"] input[type="text"]',
    '[data-qa*="skill"] input[type="search"]',
    'input[placeholder*="навык"]',
    'input[placeholder*="Навык"]',
    'input[placeholder*="Добавить навык"]',
    'input[placeholder*="skill"]',
    'input[name*="skill"]',
    // hh.ru 2024 Magritte
    '[data-qa="resume-block-skills-and-growth"] input',
    'div.bloko-tags-input input',
    'input.bloko-tags-input__input',
  ]

  let inputEl: Locator | null = null
  for (const sel of inputSelectors) {
    const el = page.locator(sel).first()
    if (await el.isVisible({ timeout: 1200 }).catch(() => false)) {
      inputEl = el
      break
    }
  }

  if (!inputEl) return false

  let addedCount = 0

  for (const skill of skills) {
    try {
      // Har bir skill uchun inputni qayta topamiz (DOM o'zgarishi mumkin)
      let currentInput = inputEl
      if (!(await currentInput.isVisible({ timeout: 800 }).catch(() => false))) {
        for (const sel of inputSelectors) {
          const el = page.locator(sel).first()
          if (await el.isVisible({ timeout: 800 }).catch(() => false)) {
            currentInput = el
            break
          }
        }
      }

      await withHhUserInputUnlocked(page, async () => {
        await currentInput.scrollIntoViewIfNeeded().catch(() => {})
        await currentInput.click({ timeout: 5000 })
        await page.waitForTimeout(150)
        await currentInput.fill('', { timeout: 2000 }).catch(() => {})
        await currentInput.type(skill, { delay: 40 })
        await page.waitForTimeout(600) // dropdown paydo bo'lishini kutish

        // Dropdown suggestiondan tanlash (agar mavjud bo'lsa)
        const suggestion = page.locator(
          '[role="listbox"] [role="option"]:first-child, ' +
          '[data-qa*="suggestion"]:first-child, ' +
          '.bloko-suggest-item:first-child, ' +
          '[data-qa="bloko-suggest-item"]:first-child, ' +
          'ul.bloko-suggest-wrap li:first-child, ' +
          '[class*="suggest"] [role="option"]:first-child'
        ).first()

        if (await suggestion.isVisible({ timeout: 1000 }).catch(() => false)) {
          await suggestion.click({ timeout: 3000 })
        } else {
          // Dropdown yo'q — Enter bilan qo'shamiz
          await page.keyboard.press('Enter')
        }
        await page.waitForTimeout(350)
      })

      addedCount++
    } catch {
      // Bir skill qo'shilmasa davom etamiz
    }
  }

  return addedCount > 0
}

// ─── NAVIGATOR / REDIRECT HELPERS ────────────────────────────────────────────

async function isResumeEditorReady(page: Page): Promise<boolean> {
  const url = page.url()
  // URL pattern
  if (/\/resume\/[^/]+(\/edit|\/fill|\/convert|\/wizard)/i.test(url) &&
    !/\/profile\/resume\/professional_role/i.test(url)) {
    return true
  }
  // DOM markers (keng)
  const markers = [
    '[data-qa="resume-title-input"]',
    '[data-qa="resume-block-position"]',
    'input[name="title"]',
    'textarea[data-qa="resume-about-text"]',
    '[data-qa="key-skills"]',
    '[data-qa="resume-block-skills"]',
    '[data-qa="resume-block-skills-and-growth"]',
    'div[contenteditable="true"]',
  ]
  for (const sel of markers) {
    if (await page.locator(sel).first().isVisible({ timeout: 500 }).catch(() => false)) return true
  }
  return false
}

async function isProfessionalRoleStep(page: Page): Promise<boolean> {
  if (/\/profile\/resume\/professional_role/i.test(page.url())) return true
  return page.getByText(/Кем вы хотите работать|What role|What job/i)
    .first().isVisible({ timeout: 600 }).catch(() => false)
}

async function chooseProfessionalRole(page: Page, roleQuery: string): Promise<boolean> {
  const query = roleQuery.trim()
  if (!query) return false

  const inputs = [
    page.locator('[data-qa*="professional-role"] input').first(),
    page.locator('[data-qa*="professional_role"] input').first(),
    page.locator('main input[type="text"]').first(),
    page.locator('main input[type="search"]').first(),
  ]

  let usedInput = false
  for (const input of inputs) {
    if (await input.isVisible({ timeout: 900 }).catch(() => false)) {
      usedInput = true
      await withHhUserInputUnlocked(page, async () => {
        await input.click({ timeout: 4000 }).catch(() => {})
        await input.fill(query, { timeout: 7000 }).catch(() => {})
        await page.waitForTimeout(700)
        await page.keyboard.press('ArrowDown').catch(() => {})
        await page.keyboard.press('Enter').catch(() => {})
      })
      break
    }
  }
  if (!usedInput) return false

  const option = page.locator('[role="listbox"] [role="option"], [data-qa*="professional-role-item"]').first()
  if (await option.isVisible({ timeout: 1200 }).catch(() => false)) {
    await withHhUserInputUnlocked(page, async () => {
      await option.click({ timeout: 5000 }).catch(() => {})
    })
  }

  const nextBtn = page.getByRole('button', {
    name: /Продолжить|Далее|Выбрать|Continue|Next|Create/i,
  }).first()
  if (await nextBtn.isVisible({ timeout: 900 }).catch(() => false)) {
    await withHhUserInputUnlocked(page, async () => {
      await nextBtn.click({ timeout: 7000 }).catch(() => {})
    })
    await page.waitForTimeout(1500)
  }
  return true
}

async function advanceResumeWizardIfNeeded(page: Page, roleQuery: string): Promise<void> {
  for (let i = 0; i < 10; i++) {
    if (await isResumeEditorReady(page)) return
    if (await isProfessionalRoleStep(page)) {
      await chooseProfessionalRole(page, roleQuery)
      await page.waitForTimeout(1200)
      continue
    }
    const next = page.getByRole('button', { name: /Продолжить|Далее|Continue|Next/i })
    if (await next.first().isVisible({ timeout: 700 }).catch(() => false)) {
      await withHhUserInputUnlocked(page, async () => {
        await next.first().click({ timeout: 6000 }).catch(() => {})
      })
      await page.waitForTimeout(1200)
      continue
    }
    return
  }
}

async function tryNavigateEditFromLinks(page: Page): Promise<boolean> {
  try {
    const href = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'))
      for (const a of links) {
        const h = a.getAttribute('href') || ''
        const t = (a.textContent || '').trim()
        if (/редакт|изменить|дополнить|заполнить/i.test(t) && /resume|applicant|резюме/i.test(h + t)) {
          return h
        }
      }
      for (const a of links) {
        const h = a.getAttribute('href') || ''
        if (/\/(applicant\/|)resume\/[^/]+(\/edit|\/fill|\/convert|\/wizard)/i.test(h)) return h
      }
      return null
    })
    if (!href) return false
    const url = href.startsWith('http') ? href : `https://hh.ru${href.startsWith('/') ? href : `/${href}`}`
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.waitForTimeout(2500)
    return true
  } catch {
    return false
  }
}

async function openFirstResumeEditor(page: Page): Promise<boolean> {
  await page.goto(HH_MY_RESUMES_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(3000)

  // Cookie/modal blokerlarni yopish
  await dismissModalIfAny(page)

  const clickables = [
    // Yangi 2024-2025 hh.ru
    page.locator('[data-qa="resume-edit-button"]').first(),
    page.locator('[data-qa="resume__button_edit"]').first(),
    page.locator('[data-qa="resume-header-edit"]').first(),
    // Matn bo'yicha
    page.getByRole('button', { name: /Редактировать резюме|Редактировать|Изменить|Дополнить|Edit resume/i }),
    page.getByRole('link', { name: /Редактировать|Изменить|Дополнить|Edit resume|Edit CV/i }),
    page.getByRole('link', { name: /Создать резюме|Новое резюме|Create resume/i }),
    page.getByRole('button', { name: /Создать резюме|Новое резюме|Create resume/i }),
    // CSS selectors
    page.locator('a[href*="/resume/"]').filter({ hasText: /Редактировать|Изменить/i }).first(),
    page.locator('[data-qa*="edit"]').filter({ hasText: /./ }).first(),
    page.locator('button:has-text("Редактировать")').first(),
    page.locator('a:has-text("Редактировать")').first(),
    page.locator('a:has-text("Дополнить резюме")').first(),
    page.locator('[class*="resume-card"] a[href*="edit"]').first(),
    page.locator('[class*="resume"] [class*="edit"]').first(),
  ]

  for (const loc of clickables) {
    const el = loc.first()
    try {
      if (await el.isVisible({ timeout: 1800 }).catch(() => false)) {
        await withHhUserInputUnlocked(page, async () => {
          await el.click({ timeout: 10_000 })
        })
        await page.waitForTimeout(3500)
        if (await isResumeEditorReady(page)) return true
      }
    } catch { /* next */ }
  }

  // Link orqali qidiruv
  if (await tryNavigateEditFromLinks(page)) return await isResumeEditorReady(page)
  return false
}

// ─── MODAL / OVERLAY DISMISSAL ────────────────────────────────────────────────

async function dismissModalIfAny(page: Page): Promise<void> {
  // Cookie qabul qilish
  const cookieBtn = page.getByRole('button', { name: /Принять|Accept|OK|Agree|Xa/i }).first()
  if (await cookieBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    await withHhUserInputUnlocked(page, async () => {
      await cookieBtn.click({ timeout: 3000 }).catch(() => {})
    })
    await page.waitForTimeout(500)
  }

  // Har qanday dialog yopish (X tugmasi)
  const closeBtn = page.getByRole('button', { name: /Закрыть|Close|X|✕/i }).first()
  if (await closeBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    await withHhUserInputUnlocked(page, async () => {
      await closeBtn.click({ timeout: 3000 }).catch(() => {})
    })
    await page.waitForTimeout(300)
  }

  // Escape bilan yopish
  try {
    const dialog = page.locator('[role="dialog"]:visible, .modal:visible').first()
    if (await dialog.isVisible({ timeout: 500 }).catch(() => false)) {
      // Agar form dialog bo'lmasa yopamiz
      const isResumeModal = await dialog.locator('input, textarea').count()
      if (isResumeModal === 0) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(400)
      }
    }
  } catch { /* ignor */ }
}

// ─── CORE DOM FILL ────────────────────────────────────────────────────────────

async function fillTitleField(page: Page, pack: AutofillPack): Promise<boolean> {
  const v = pack.resumeTitleRu.trim()
  if (!v) return false

  // Role-based
  const byRole = [
    page.getByRole('textbox', { name: /название|заголовок|должность|resume title|position/i }),
    page.getByLabel(/название резюме|заголовок|должность/i),
    page.getByPlaceholder(/название|должность|position|title/i),
  ]
  for (const loc of byRole) {
    const f = loc.first()
    if (await f.isVisible({ timeout: 1000 }).catch(() => false)) {
      if (await tryHardFill(f, v)) return true
    }
  }

  // Selector-based
  return safeFill(page, TITLE_SELECTORS, v)
}

async function fillAboutField(page: Page, pack: AutofillPack): Promise<boolean> {
  const v = pack.aboutRu.trim()
  if (!v) return false

  // Yangi hh.ru: contenteditable div
  for (const sel of ABOUT_CONTENTEDITABLE_SELECTORS) {
    if (await fillContentEditable(page, sel, v)) return true
  }

  // Role-based textarea
  const byRole = [
    page.getByRole('textbox', { name: /о себе|about|summary|обо мне/i }),
    page.getByLabel(/о себе|о Вас|about yourself|Расскажите/i),
    page.getByPlaceholder(/о себе|about|себе|Расскажите/i),
  ]
  for (const loc of byRole) {
    const f = loc.first()
    if (await f.isVisible({ timeout: 1000 }).catch(() => false)) {
      if (await tryHardFill(f, v)) return true
    }
  }

  // Selector-based
  return safeFill(page, ABOUT_SELECTORS, v)
}

async function fillSkillsField(page: Page, pack: AutofillPack): Promise<boolean> {
  const v = pack.skillsLineRu.trim()
  if (!v) return false

  // Eng avval tag-by-tag urinib ko'ramiz (hh.ru tag system)
  if (await fillSkillsTagByTag(page, v)) return true

  // Fallback: oddiy input fill
  const SKILLS_SELECTORS = [
    'input[data-qa="skills-input"]',
    '[data-qa="key-skills"] input',
    '[data-qa="resume-block-skills"] input',
    '[data-qa*="skill"] input[type="text"]',
    'input[placeholder*="навык"]',
    'input[placeholder*="Навык"]',
    'input[name*="skill"]',
    '[data-qa="resume-block-skills-and-growth"] input',
  ]
  return safeFill(page, SKILLS_SELECTORS, v)
}

/** Barcha uch maydonni DOM orqali to'ldirish */
async function domFillMissing(
  page: Page,
  pack: AutofillPack,
  filled: Set<VisionField>,
): Promise<void> {
  await ensureHhAutomationBanner(page, BANNER_AUTOFILL)

  // Cookie/modal blokerlarni avval yopamiz
  await dismissModalIfAny(page)

  if (!filled.has('resumeTitle')) {
    if (await fillTitleField(page, pack)) {
      filled.add('resumeTitle')
    }
  }

  if (!filled.has('about')) {
    if (await fillAboutField(page, pack)) {
      filled.add('about')
    }
  }

  if (!filled.has('skills')) {
    if (await fillSkillsField(page, pack)) {
      filled.add('skills')
    }
  }
}

// ─── SAVE RESUME ─────────────────────────────────────────────────────────────

async function clickSaveResume(page: Page): Promise<boolean> {
  const candidates = [
    page.getByRole('button', { name: /^Сохранить$|^Save$|Сақтау/i }),
    page.locator('[data-qa="resume-save-button"]').first(),
    page.locator('[data-qa*="save"] button').filter({ hasText: /Сохранить/i }).first(),
    page.locator('button[data-qa="submit-button"]').first(),
    page.locator('button:has-text("Сохранить")').last(),
    page.locator('button:has-text("Save")').last(),
    page.locator('[type="submit"]:has-text("Сохранить")').first(),
    // Footer area
    page.locator('footer button:has-text("Сохранить")').first(),
    page.locator('[class*="footer"] button:has-text("Сохранить")').first(),
  ]

  for (const loc of candidates) {
    const btn = loc.first ? loc.first() : loc
    try {
      if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await withHhUserInputUnlocked(page, async () => {
          await btn.scrollIntoViewIfNeeded().catch(() => {})
          await btn.click({ timeout: 12_000 })
          await page.waitForTimeout(4500)
        })
        // Muvaffaqiyatli saqlash tekshiruvi
        const successSignal = page.locator(
          ':text("Резюме сохранено"), :text("Сохранено"), :text("Resume saved"), [data-qa="resume-save-success"]'
        ).first()
        if (await successSignal.isVisible({ timeout: 3000 }).catch(() => false)) return true
        // URL o'zgarishi: editor'dan chiqib ketgandan ko'ra editor'da saqlanishni afzal ko'ramiz
        return true
      }
    } catch { /* next */ }
  }
  return false
}

async function tryVisionSaveClick(page: Page): Promise<boolean> {
  const ok = await hhVisionClick(
    page,
    'Click the main resume form save button labeled Сохранить (or Save) — the primary blue button at the bottom of the form, not unrelated actions.',
  )
  if (ok) await page.waitForTimeout(4000)
  return ok
}

async function attemptSaveResume(page: Page): Promise<boolean> {
  // Avval DOM usuli
  if (await clickSaveResume(page)) return true
  // Vision fallback
  if (await tryVisionSaveClick(page)) return true
  return false
}

// ─── VISION LOOP ─────────────────────────────────────────────────────────────

async function typeIntoFocused(page: Page, text: string): Promise<void> {
  const v = text.trim()
  if (!v) return
  await withHhUserInputUnlocked(page, async () => {
    await page.waitForTimeout(220)
    await page.keyboard.press('Control+A')
    await page.keyboard.press('Meta+A')
    await page.keyboard.press('Backspace')
    await page.keyboard.insertText(v)
    await page.waitForTimeout(200)
  })
}

async function clickNormalized(page: Page, nx: number, ny: number): Promise<boolean> {
  const vp = page.viewportSize()
  if (!vp || vp.width < 80 || vp.height < 80) return false
  const x = Math.round(Math.min(1, Math.max(0, nx)) * vp.width)
  const y = Math.round(Math.min(1, Math.max(0, ny)) * vp.height)
  await withHhUserInputUnlocked(page, async () => {
    await page.mouse.click(x, y)
    await page.waitForTimeout(500)
  })
  return true
}

async function executeVisionPlan(
  page: Page,
  plan: VisionPlan,
  pack: AutofillPack,
  filled: Set<VisionField>,
): Promise<void> {
  const vp = page.viewportSize()
  if (!vp) return

  if (plan.action === 'scroll' && plan.scrollDown != null) {
    await withHhUserInputUnlocked(page, async () => {
      await page.mouse.move(vp.width / 2, Math.min(vp.height - 40, vp.height * 0.55))
      await page.mouse.wheel(0, plan.scrollDown!)
      await page.waitForTimeout(650)
    })
    return
  }

  if (plan.action === 'press' && plan.key) {
    await withHhUserInputUnlocked(page, async () => {
      await page.keyboard.press(plan.key!)
      await page.waitForTimeout(450)
    })
    return
  }

  if (plan.action === 'click' && plan.nx != null && plan.ny != null) {
    const minConf = 0.25
    if (plan.confidence < minConf) {
      // Past confidence — scroll qilamiz
      await withHhUserInputUnlocked(page, async () => {
        await page.mouse.wheel(0, 380)
        await page.waitForTimeout(500)
      })
      return
    }
    await clickNormalized(page, plan.nx, plan.ny)
    if (plan.afterClickTypeField) {
      const t =
        plan.afterClickTypeField === 'resumeTitle' ? pack.resumeTitleRu
        : plan.afterClickTypeField === 'about' ? pack.aboutRu
        : pack.skillsLineRu

      if (plan.afterClickTypeField === 'skills') {
        // Skills uchun alohida tag-by-tag
        await page.waitForTimeout(300)
        await fillSkillsTagByTag(page, t)
        filled.add('skills')
      } else {
        await typeIntoFocused(page, t)
        filled.add(plan.afterClickTypeField)
      }
    }
    return
  }

  if (plan.action === 'done') {
    await page.waitForTimeout(400)
  }
}

// ─── VISION AGENT MAIN LOOP ───────────────────────────────────────────────────

async function runVisionResumeAgent(
  page: Page,
  pack: AutofillPack,
  roleQuery: string,
): Promise<{ filled: VisionField[]; saved: boolean }> {
  const filled = new Set<VisionField>()
  const maxSteps = 55  // Ko'proq qadam — murakkabroq holatlar uchun
  let stagnation = 0
  let lastProgressKey = ''
  let domAttempts = 0

  await page.goto(HH_MY_RESUMES_URL, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForTimeout(3000)
  await dismissModalIfAny(page)

  for (let step = 0; step < maxSteps; step++) {
    await ensureHhAutomationBanner(page, BANNER_AUTOFILL)
    await dismissModalIfAny(page)
    await advanceResumeWizardIfNeeded(page, roleQuery)

    // DOM fill har qadam (tez to'ldirish uchun)
    await domFillMissing(page, pack, filled)

    const progressKey = `${filledInOrder(filled).join('|')}|${page.url().split('?')[0]}`
    if (progressKey === lastProgressKey) {
      stagnation++
    } else {
      stagnation = 0
      lastProgressKey = progressKey
    }

    // Stagnatsiya: qayta urinib ko'ramiz
    if (stagnation >= 5) {
      domAttempts++
      if (domAttempts <= 3) {
        // Resume editor sahifasini qayta ochamiz
        const opened = await openFirstResumeEditor(page)
        if (opened) {
          await advanceResumeWizardIfNeeded(page, roleQuery)
          await domFillMissing(page, pack, filled)
        }
      } else {
        // Scroll qilib yuklanmagan elementlarni topamiz
        await withHhUserInputUnlocked(page, async () => {
          await page.mouse.wheel(0, 500)
          await page.waitForTimeout(800)
          await page.mouse.wheel(0, 500)
          await page.waitForTimeout(500)
        })
        await domFillMissing(page, pack, filled)
      }
      stagnation = 0
    }

    // Barcha 3 maydon to'ldirildi — saqlaymiz
    if (filled.size >= 3) {
      // Scroll down to save button
      await withHhUserInputUnlocked(page, async () => {
        await page.keyboard.press('End')
        await page.waitForTimeout(600)
      })
      if (await attemptSaveResume(page)) {
        return { filled: [...filled] as VisionField[], saved: true }
      }
    }

    // Vision AI qadam
    const b64 = await screenshotPngBase64(page)
    if (!b64) {
      await page.waitForTimeout(800)
      continue
    }

    const plan = await fetchVisionPlan({
      imageBase64: b64,
      pageUrl: page.url(),
      stepIndex: step,
      maxSteps,
      filledFields: [...filled],
      pack,
    })

    if (!plan) {
      // Vision API javob bermadi — scroll qilamiz
      await withHhUserInputUnlocked(page, async () => {
        await page.mouse.wheel(0, 360)
        await page.waitForTimeout(600)
      })
      continue
    }

    if (plan.done) {
      if (filled.size >= 3) {
        if (await attemptSaveResume(page)) {
          return { filled: [...filled] as VisionField[], saved: true }
        }
      }
      // done=true lekin hali to'liq emas — davom etamiz
    }

    await executeVisionPlan(page, plan, pack, filled)

    // Har qadam oxirida to'ldirilgan bo'lsa saqlaymiz
    if (plan.done && filled.size >= 3) {
      if (await attemptSaveResume(page)) {
        return { filled: [...filled] as VisionField[], saved: true }
      }
    }
  }

  // Loop tugadi — oxirgi urinish
  await domFillMissing(page, pack, filled)
  const saved = filled.size >= 3 && (await attemptSaveResume(page))
  return { filled: [...filled] as VisionField[], saved }
}

// ─── PURE DOM FALLBACK AGENT ──────────────────────────────────────────────────

async function runDomResumeAutofill(
  page: Page,
  pack: AutofillPack,
  priorFilled: Set<VisionField>,
  roleQuery: string,
): Promise<{ filled: VisionField[]; saved: boolean; error?: string }> {
  const filled = new Set<VisionField>(priorFilled)

  const opened = await openFirstResumeEditor(page)
  if (!opened) {
    return {
      filled: [...filled] as VisionField[],
      saved: false,
      error: '«Мои резюме» (hh.ru/applicant/my_resumes) dan tahrirlash sahifasi ochilmadi. Hisobda rezyume borligini tekshiring.',
    }
  }

  await page.waitForTimeout(1500)
  await advanceResumeWizardIfNeeded(page, roleQuery)
  await dismissModalIfAny(page)

  // 3 marta urinib ko'ramiz (sahifa o'zgarishi ehtimolini hisobga olgan holda)
  for (let attempt = 0; attempt < 3; attempt++) {
    await domFillMissing(page, pack, filled)
    if (filled.size >= 3) break

    // Sahifani pastga scrolllab ko'ramiz
    await withHhUserInputUnlocked(page, async () => {
      await page.keyboard.press('End')
      await page.waitForTimeout(800)
    })
    await domFillMissing(page, pack, filled)
    if (filled.size >= 3) break

    await page.waitForTimeout(1000)
  }

  const list = filledInOrder(filled)

  if (filled.size === 0) {
    return {
      filled: [],
      saved: false,
      error: 'DOM: nom / «О себе» / ko\'nikmalar maydonlari topilmadi. hh.ru dizayn o\'zgangan bo\'lishi mumkin.',
    }
  }

  // Sahifa pastiga tushib saqlaymiz
  await withHhUserInputUnlocked(page, async () => {
    await page.keyboard.press('End')
    await page.waitForTimeout(600)
  })

  if (filled.size >= 3) {
    const saved = await attemptSaveResume(page)
    if (saved) return { filled: list, saved: true }
    return {
      filled: list,
      saved: false,
      error: `To'ldirildi: ${list.join(', ')}. «Сохранить» tugmasi topilmadi — brauzerda qo'lda saqlang.`,
    }
  }

  return {
    filled: list,
    saved: false,
    error: `Qisman to'ldirildi: ${list.join(', ')}. Qolganlarni brauzerda to'ldiring.`,
  }
}

// ─── PUBLIC ENTRY POINT ───────────────────────────────────────────────────────

/**
 * JARVIS-LEVEL: hh.ru rezyumeni profildan AI bilan to'liq to'ldiradi.
 * 
 * 1. AI autofill pack generatsiya (resumeTitle, about, skills — rus tilida, professional)
 * 2. Vision Agent (skrinshot-plan tsikli, 55 qadam)
 * 3. DOM fallback (keng selector to'plami, tag-by-tag skills, contenteditable support)
 * 4. Saqlash (ko'p usulda: DOM + vision click)
 */
export async function autofillHhResumeFromProfile(
  profileJson: string,
): Promise<{ ok: boolean; filled: string[]; error?: string }> {
  return withHhSessionLock(async () => {
    const filled: string[] = []

    const session = await ensureHhPersistentSession()
    if (!session.ok) {
      return { ok: false, filled, error: session.error }
    }

    const page = await getHhPage()
    if (!page) {
      return {
        ok: false,
        filled,
        error: 'hh.ru sessiyasi yo\'q — avval «hh.ru ga kirish» tugmasini bosing.',
      }
    }

    await ensureHhAutomationBanner(page, BANNER_AUTOFILL)
    await lockHhUserInput(page)

    try {
      // 1. AI matnlarini generatsiya qilamiz
      const packResult = await fetchAutofillPack(profileJson)
      if (!packResult.ok) {
        return { ok: false, filled, error: packResult.error }
      }

      const pack = packResult.pack
      const roleQuery = buildResumeRoleQuery(profileJson, pack)
      const prior = new Set<VisionField>()

      // 2. Vision Agent (agar yoqilgan bo'lsa)
      if (hhResumeVisionAgentEnabled()) {
        const v = await runVisionResumeAgent(page, pack, roleQuery)
        for (const f of v.filled) prior.add(f)
        if (v.saved && prior.size > 0) {
          return { ok: true, filled: filledInOrder(prior) }
        }
      }

      // 3. DOM Fallback (vision yetarli bo'lmasa)
      const dom = await runDomResumeAutofill(page, pack, prior, roleQuery)
      const merged = new Set<VisionField>([...prior, ...dom.filled])
      const out = filledInOrder(merged)

      if (dom.saved) {
        return { ok: true, filled: out }
      }

      if (out.length === 0) {
        return {
          ok: false,
          filled: [],
          error: dom.error ?? 'Avtomatik to\'ldirish ishlamadi. hh.ru/applicant/my_resumes ni brauzerda tekshiring.',
        }
      }

      // Qisman to'ldirildi
      return {
        ok: false,
        filled: out,
        error: dom.error ?? `Qisman to'ldirildi: ${out.join(', ')}. «Сохранить» tugmasini qo'lda bosing.`,
      }
    } finally {
      await unlockHhUserInput(page).catch(() => {})
      await removeHhAutomationBanner(page).catch(() => {})
    }
  })
}
