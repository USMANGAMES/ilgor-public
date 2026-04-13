import type { Page } from 'playwright'
import { ensureHhPersistentSession, getHhPage } from './hhBrowserLogin'
import { getApiBaseMain } from './apiBase'
import { HH_MY_RESUMES_URL } from './hhUrls'
import { withHhSessionLock } from './hhSessionLock'
import { hhVisionClick, visionFirst, visionPrimary } from './hhVisionClick'
import { ensureHhAutomationBanner, removeHhAutomationBanner } from './hhAutomationBanner'
import {
  lockHhUserInput,
  unlockHhUserInput,
  withHhUserInputUnlocked,
} from './hhUserInputLock'

const BANNER_APPLY =
  'Job Hunter Global AI — vakansiyalarga topshirilmoqda. Brauzerni bosmang / Do not interact with this tab.'

/** Vision: vakansiya sahifasida topshirishni boshlash. */
const VISION_INSTR_OPEN_RESPOND = `On the job vacancy page (HeadHunter-style), click the main prominent control to START applying / respond to this vacancy. Any language: Откликнуться, Respond, Apply, Ariza, etc. Must be the vacancy action, not site menu, not unrelated tabs. Click the center of that button or link.`

/** Vision: qopqoq xat maydonini ochadigan tugma (RU/EN/UZ va h.k. matnlar). */
const VISION_INSTR_ADD_COVER = `In the job application modal (title may be in Russian, English, or Uzbek), click the control that adds or expands the COVER LETTER / motivation letter field. Examples: "Добавить сопроводительное", "Add cover letter", "Сопроводительное хат қўшиш", "Qo'shimcha xat". It is usually a text-style or secondary button, NOT the large solid blue final submit. Click the center of that control only.`

/** Vision: yakuniy topshirish tugmasi. */
const VISION_INSTR_SUBMIT = `In the same application modal, click the MAIN primary action button to submit/send the application (after cover letter). Examples: "Откликнуться", "Отправить", "Apply", "Respond", "Send", "Submit", "Yuborish", "Жіберу". Choose the solid blue (or primary) footer button — NOT "Add cover letter", NOT close (X). Click the center of that button.`

/** Vision: ish qidiruv holati popup — Saqlash. */
const VISION_INSTR_SAVE_OVERLAY = `A small dialog or panel about job search status (actively looking, considering offers, or similar in any language). Click the green or primary Save / Confirm button (e.g. Сохранить, Save, Saqlash, Сақтау) to close it. Not Cancel unless Save is missing.`

/** Vision: katta bo‘sh matn maydoni (soprovoditelnoe pismo). */
const VISION_INSTR_FOCUS_TEXTAREA = `In the application modal, click inside the large empty multiline text area for the cover letter / motivation letter (Сопроводительное письмо, Cover letter, etc.) so it receives focus. Click the center of the text area, not buttons.`

export interface ApplyResult {
  url: string
  title: string
  ok: boolean
  error?: string
}

async function generateCoverLetterApi(
  profileJson: string,
  jobTitle: string,
  jobSnippet: string,
  jobDescription: string,
): Promise<string | null> {
  try {
    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/cover-letter`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profileJson,
        jobTitle,
        jobSnippet,
        jobDescription: jobDescription || undefined,
      }),
    })
    if (!r.ok) return null
    const data = (await r.json()) as { letter?: string }
    return data.letter?.trim() || null
  } catch {
    return null
  }
}

function fallbackMotivationLetter(
  jobTitle: string,
  jobTextSample: string,
  profileJson: string,
): string {
  let name = 'Кандидат'
  try {
    const p = JSON.parse(profileJson) as { fullName?: string }
    if (typeof p.fullName === 'string' && p.fullName.trim()) name = p.fullName.trim()
  } catch {
    /* ignore */
  }
  const sample = (jobTextSample || jobTitle).slice(0, 400)
  const cyr = /[\u0400-\u04FF]/.test(sample)
  const lat = /[a-zA-Z]{3,}/.test(sample) && !cyr
  if (lat) {
    return `Hello,\n\nI am interested in the position "${jobTitle}". My background matches the requirements; please find my resume attached in the application.\n\nBest regards,\n${name}`
  }
  return `Здравствуйте!\n\nМеня заинтересовала вакансия «${jobTitle}». Опыт и навыки соответствуют описанию; готов(а) обсудить задачи и вклад в команду.\n\nС уважением,\n${name}`
}

async function extractVacancyDescription(page: Page): Promise<string> {
  const trySelectors = [
    '[data-qa="vacancy-description"]',
    '[data-qa="vacancy-view"] [data-qa="vacancy-description"]',
    '.vacancy-description',
    '[data-qa="vacancy-section-text"]',
  ]
  for (const sel of trySelectors) {
    const el = page.locator(sel).first()
    if (await el.isVisible({ timeout: 1200 }).catch(() => false)) {
      const t = (await el.innerText().catch(() => '')).trim()
      if (t.length > 60) return t
    }
  }
  try {
    const t = await page.evaluate(() => {
      const d = document.querySelector('[data-qa="vacancy-description"]')
      return (d?.textContent || '').trim()
    })
    if (t.length > 60) return t
  } catch {
    /* ignore */
  }
  return ''
}

async function dismissHhOverlays(page: Page): Promise<void> {
  // 1. Job search status dialog
  const statusDlg = page
    .locator(
      ':text("Активно ищу"), :text("Рассматриваю"), :text("Actively looking"), :text("Considering offers"), :text("Faol qidiruv"), :text("Ishni faol izlayapman")',
    )
    .first()

  if (await statusDlg.isVisible({ timeout: 2000 }).catch(() => false)) {
    if (visionPrimary()) {
      await hhVisionClick(page, VISION_INSTR_SAVE_OVERLAY)
      await page.waitForTimeout(600)
    }
    if (await statusDlg.isVisible({ timeout: 800 }).catch(() => false)) {
      const save = page.getByRole('button', { name: /Сохранить|Save|Сақтау|Saqlash/i }).first()
      await withHhUserInputUnlocked(page, async () => {
        await save.click({ timeout: 5000 }).catch(() => {})
      })
      await page.waitForTimeout(700)
    }
  }

  // 2. Cookie bannerlar
  const cookieBtn = page.getByRole('button', { name: /Принять|Accept|OK|Agree/i }).first()
  if (await cookieBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    await withHhUserInputUnlocked(page, async () => {
      await cookieBtn.click({ timeout: 3000 }).catch(() => {})
    })
    await page.waitForTimeout(400)
  }

  // 3. Tasodifiy bloker dialog (X bilan yopish)
  const closeModalBtn = page.locator(
    '[data-qa="modal-close"], button[aria-label="Close"], button[aria-label="Закрыть"], .modal__close'
  ).first()
  if (await closeModalBtn.isVisible({ timeout: 600 }).catch(() => false)) {
    // Agar bu ariza modal emas bo'lsa
    const isApplyModal = await page.locator('[data-qa="vacancy-response-submit"], [data-qa="vacancy-response-letter"]').count()
    if (isApplyModal === 0) {
      await withHhUserInputUnlocked(page, async () => {
        await closeModalBtn.click({ timeout: 3000 }).catch(() => {})
      })
      await page.waitForTimeout(400)
    }
  }
}

async function applicationModalOpen(page: Page): Promise<boolean> {
  if (await page.getByRole('dialog').isVisible({ timeout: 3000 }).catch(() => false)) {
    return true
  }
  return await page
    .getByText(/Отклик на вакансию|Apply for (the )?job|Apply for this vacancy|Вакансияга ариза/)
    .first()
    .isVisible({ timeout: 1200 })
    .catch(() => false)
}

function getLetterArea(page: Page) {
  return page
    .locator('[data-qa="vacancy-response-letter"]')
    .or(
      page.getByPlaceholder(
        /сопроводительное|сопроводитель|cover letter|motivation|letter|хат|xat|qisqa|сопровод/i,
      ),
    )
    .or(page.locator('textarea[name*="letter"]'))
    .first()
}

/** Modal: textarea yashirin — RU/EN/UZ; keyin vision (skrinshot). */
async function revealCoverLetterField(page: Page): Promise<void> {
  const letterArea = getLetterArea(page)

  if (await letterArea.isVisible({ timeout: 1500 }).catch(() => false)) return

  const tryVision = () => hhVisionClick(page, VISION_INSTR_ADD_COVER)

  if (visionPrimary() || visionFirst()) {
    await tryVision()
    if (await letterArea.isVisible({ timeout: 4000 }).catch(() => false)) return
  }

  const tryButtons = [
    page.getByRole('button', {
      name: /Добавить сопроводительное|Add cover letter|add cover|Write a cover|Написать сопроводительное|Сопроводительное хат|Qo'shimcha xat|Qo‘shimcha xat/i,
    }),
    page.getByRole('link', {
      name: /Добавить сопроводительное|Add cover letter|add cover|Write a cover|Сопроводительное хат|Qo'shimcha xat/i,
    }),
    page.locator('[data-qa="vacancy-response-add-cover-letter"]'),
    page.locator('button:has-text("Добавить сопроводительное")'),
    page.locator('a:has-text("Добавить сопроводительное")'),
    page.locator('button:has-text("Add cover letter")'),
    page.locator('a:has-text("Add cover letter")'),
    page.locator('button:has-text("Написать сопроводительное")'),
  ]

  for (const loc of tryButtons) {
    const btn = loc.first()
    if (await btn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await withHhUserInputUnlocked(page, async () => {
        await btn.click({ timeout: 8000 }).catch(() => {})
      })
      await page.waitForTimeout(1200)
      if (await letterArea.isVisible({ timeout: 4000 }).catch(() => false)) return
    }
  }

  if (await letterArea.isVisible({ timeout: 800 }).catch(() => false)) return
  await tryVision()
}

function responseModalRoot(page: Page) {
  return page
    .locator('[role="dialog"]')
    .or(page.locator('[data-qa="magritte-overlay"]'))
    .last()
}

async function clickFinalSubmit(page: Page): Promise<boolean> {
  const modal = responseModalRoot(page)

  const inModal = (sel: string) => modal.locator(sel).first()

  const tryClick = async (loc: ReturnType<Page['locator']>) => {
    if (await loc.isVisible({ timeout: 2500 }).catch(() => false)) {
      await withHhUserInputUnlocked(page, async () => {
        await loc.click({ timeout: 10_000 })
      })
      return true
    }
    return false
  }

  const tryAllLocators = async () => {
    if (await tryClick(inModal('button:has-text("Отправить")'))) return true
    if (await tryClick(inModal('button:has-text("Send")'))) return true
    if (await tryClick(inModal('button:has-text("Submit")'))) return true
    if (await tryClick(inModal('button:has-text("Apply")'))) return true
    if (await tryClick(inModal('[data-qa="vacancy-response-submit"]'))) return true
    if (await tryClick(inModal('button:has-text("Откликнуться")'))) return true
    if (await tryClick(inModal('button:has-text("Respond")'))) return true

    if (await tryClick(page.locator('button:has-text("Отправить")').first())) return true
    if (await tryClick(page.getByRole('button', { name: /^(Send|Submit|Apply|Respond)$/i }).last()))
      return true
    if (await tryClick(page.locator('[data-qa="vacancy-response-submit"]').first())) return true
    if (await tryClick(page.locator('button:has-text("Откликнуться")').last())) return true
    return false
  }

  if (visionPrimary()) {
    if (await hhVisionClick(page, VISION_INSTR_SUBMIT)) return true
  }

  if (await tryAllLocators()) return true
  return hhVisionClick(page, VISION_INSTR_SUBMIT)
}

/**
 * Bitta vakansiyaga topshirish: sahifadan tavsif o‘qiladi, tilga mos xat, «Отправить» / Откликнуться.
 */
async function applyToOneJob(
  page: Page,
  url: string,
  profileJson: string,
  listingSnippet: string,
): Promise<ApplyResult> {
  let title = ''
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.waitForTimeout(1800)
    await ensureHhAutomationBanner(page, BANNER_APPLY)

    const titleEl = page.locator('[data-qa="vacancy-title"], h1').first()
    title = (await titleEl.innerText().catch(() => '')).trim() || url

    const fromPage = await extractVacancyDescription(page)
    const jobContext = [fromPage, listingSnippet].filter(Boolean).join('\n\n').slice(0, 15_000)

    let coverLetter =
      (await generateCoverLetterApi(
        profileJson,
        title,
        listingSnippet,
        fromPage || listingSnippet,
      )) || null
    if (!coverLetter?.trim()) {
      coverLetter = fallbackMotivationLetter(title, jobContext, profileJson)
    }

    const alreadyBefore = await page
      .locator(
        ':text("Вы уже откликнулись"), :text("Уже откликнулись"), :text("Already applied"), :text("already responded")',
      )
      .first()
      .isVisible({ timeout: 1500 })
      .catch(() => false)
    if (alreadyBefore) {
      return { url, title, ok: true, error: 'Avval topshirilgan' }
    }

    let clickedRespond = false

    if (visionPrimary()) {
      if (await hhVisionClick(page, VISION_INSTR_OPEN_RESPOND)) {
        await page.waitForTimeout(2600)
        if (await applicationModalOpen(page)) clickedRespond = true
      }
    }

    const byDataQa = page
      .locator(
        '[data-qa="vacancy-response-link-top"], [data-qa="vacancy-response-link-bottom"]',
      )
      .first()

    if (!clickedRespond && (await byDataQa.isVisible({ timeout: 6000 }).catch(() => false))) {
      await withHhUserInputUnlocked(page, async () => {
        await byDataQa.click({ timeout: 10_000 })
      })
      clickedRespond = true
    }

    if (!clickedRespond) {
      const byRole = page.getByRole('button', {
        name: /Откликнуться|Respond|Apply|Ariza|Қабылдау|Жіберу/i,
      }).first()
      if (await byRole.isVisible({ timeout: 4000 }).catch(() => false)) {
        await withHhUserInputUnlocked(page, async () => {
          await byRole.click({ timeout: 10_000 })
        })
        clickedRespond = true
      }
    }

    if (!clickedRespond) {
      const linkApply = page
        .locator(
          'a:has-text("Откликнуться"), button:has-text("Откликнуться"), a:has-text("Respond"), a:has-text("Apply")',
        )
        .first()
      if (await linkApply.isVisible({ timeout: 3000 }).catch(() => false)) {
        await withHhUserInputUnlocked(page, async () => {
          await linkApply.click({ timeout: 10_000 })
        })
        clickedRespond = true
      }
    }

    if (!clickedRespond) {
      const v = await hhVisionClick(page, VISION_INSTR_OPEN_RESPOND)
      if (!v) {
        return { url, title, ok: false, error: 'Topshirish tugmasi topilmadi (DOM + vision)' }
      }
      await page.waitForTimeout(2200)
    }
    await page.waitForTimeout(2200)
    await dismissHhOverlays(page)

    await page
      .locator(
        ':text("Отклик на вакансию"), :text("Apply for the job"), :text("Apply for this vacancy"), :text("Вакансияга ариза")',
      )
      .first()
      .waitFor({ state: 'visible', timeout: 12_000 })
      .catch(() => {
        /* layout / til boshqacha */
      })

    // Rezyume tanlash (agar bir nechta bo'lsa)
    const resumeSelectSelectors = [
      '[data-qa="resume-select"]',
      '[data-qa="resume-select-button"]',
      '[data-qa="resume-select-wrapper"]',
      'button:has-text("Выбрать резюме")',
      '[class*="resume-select"]',
    ]
    for (const sel of resumeSelectSelectors) {
      const resumeSelect = page.locator(sel).first()
      if (await resumeSelect.isVisible({ timeout: 2000 }).catch(() => false)) {
        // Birinchi rezyumeni tanlaymiz
        const firstResumeSelectors = [
          '[data-qa="resume-select-item"]',
          '[data-qa^="resume-item"]',
          '[data-qa="resume-list-item"]',
          '[class*="resume-item"]:first-child',
          '[role="radio"]:first-child',
          '[role="option"]:first-child',
        ]
        for (const resSelSel of firstResumeSelectors) {
          const firstResume = page.locator(resSelSel).first()
          if (await firstResume.isVisible({ timeout: 2000 }).catch(() => false)) {
            await withHhUserInputUnlocked(page, async () => {
              await firstResume.click({ timeout: 5000 }).catch(() => {})
            })
            await page.waitForTimeout(1200)
            break
          }
        }
        break
      }
    }

    await dismissHhOverlays(page)
    await revealCoverLetterField(page)
    await dismissHhOverlays(page)

    const letterArea = getLetterArea(page)

    await letterArea.waitFor({ state: 'visible', timeout: 12_000 }).catch(() => {})
    if (!(await letterArea.isVisible({ timeout: 2000 }).catch(() => false))) {
      if (visionPrimary()) {
        await hhVisionClick(page, VISION_INSTR_FOCUS_TEXTAREA)
        await page.waitForTimeout(800)
      }
    }

    if (await letterArea.isVisible({ timeout: 3000 }).catch(() => false)) {
      await withHhUserInputUnlocked(page, async () => {
        await letterArea.click({ timeout: 3000 }).catch(() => {})
        await letterArea.fill(coverLetter, { timeout: 15_000 })
      })
    } else {
      return {
        url,
        title,
        ok: false,
        error:
          'Сопроводительное письмо ochilmadi — «Добавить сопроводительное» yoki textarea topilmadi',
      }
    }

    const submitted = await clickFinalSubmit(page)
    if (!submitted) {
      return {
        url,
        title,
        ok: false,
        error: 'Отправить / Откликнуться (modal) topilmadi',
      }
    }
    await page.waitForTimeout(3500)

    return { url, title, ok: true }
  } catch (e) {
    return {
      url,
      title: title || url,
      ok: false,
      error: e instanceof Error ? e.message : String(e),
    }
  }
}

/**
 * Bir nechta vakansiyaga ketma-ket topshirish.
 * Har bir topshirish orasida 30-50 sek kutish (rate limiting).
 * Yakunda foydalanuvchini hh.ru rezyume/profil bo‘limiga yo‘naltiramiz.
 */
export async function applyToHhJobs(
  jobs: { url: string; title: string; snippet: string }[],
  profileJson: string,
  onProgress?: (result: ApplyResult, index: number, total: number) => void,
): Promise<{
  ok: boolean
  results: ApplyResult[]
  error?: string
}> {
  return withHhSessionLock(async () => {
    const session = await ensureHhPersistentSession()
    if (!session.ok) {
      return { ok: false, results: [], error: session.error }
    }
    const page = await getHhPage()
    if (!page) {
      return {
        ok: false,
        results: [],
        error: 'hh.ru sessiyasi topilmadi — avval brauzerda kiring.',
      }
    }

    await ensureHhAutomationBanner(page, BANNER_APPLY)
    await lockHhUserInput(page)
    const results: ApplyResult[] = []

    try {
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i]

      const result = await applyToOneJob(page, job.url, profileJson, job.snippet)
      results.push(result)
      onProgress?.(result, i, jobs.length)

      if (i < jobs.length - 1) {
        const delay = 30_000 + Math.random() * 20_000
        await page.waitForTimeout(delay)
      }
    }

    const anyOk = results.some((x) => x.ok)
    if (anyOk) {
      try {
        await page.goto(HH_MY_RESUMES_URL, {
          waitUntil: 'domcontentloaded',
          timeout: 45_000,
        })
      } catch {
        /* best effort — profilni foydalanuvchi qo‘lda ham tekshirishi mumkin */
      }
    }

    return { ok: true, results }
    } finally {
      await unlockHhUserInput(page).catch(() => {})
      await removeHhAutomationBanner(page).catch(() => {})
    }
  })
}
