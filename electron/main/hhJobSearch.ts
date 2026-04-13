import { ensureHhPersistentSession, getHhPage } from './hhBrowserLogin'
import { withHhSessionLock } from './hhSessionLock'

export interface HhVacancy {
  title: string
  company: string
  url: string
  snippet: string
}

const GOTO_MS = 55_000
const PARSE_MS = 25_000
const WAIT_AFTER_LOAD_MS = 2800

function scrapeVacanciesFromDom(maxResults: number): Array<{
  title: string
  url: string
  company: string
  snippet: string
}> {
  const normUrl = (h: string) => {
    if (!h) return ''
    const pathOnly = h.split('?')[0]
    if (pathOnly.startsWith('http')) return pathOnly
    if (pathOnly.startsWith('//')) return `https:${pathOnly}`
    if (pathOnly.startsWith('/')) return `https://hh.ru${pathOnly}`
    return `https://hh.ru/${pathOnly.replace(/^\/+/, '')}`
  }

  const out: Array<{
    title: string
    url: string
    company: string
    snippet: string
  }> = []
  const seen = new Set<string>()

  const add = (
    title: string,
    href: string | null,
    card: Element | null | undefined,
  ) => {
    if (out.length >= maxResults || !title?.trim() || !href) return
    if (!href.includes('/vacancy/')) return
    if (href.includes('/vacancy/similar')) return
    const full = normUrl(href)
    if (!full || seen.has(full)) return
    seen.add(full)

    let company = ''
    let snippet = ''
    if (card) {
      const ce = card.querySelector(
        '[data-qa="vacancy-serp__vacancy-employer"], [data-qa="vacancy-serp__vacancy-employer-name"]',
      )
      const se = card.querySelector(
        '[data-qa="vacancy-serp__vacancy_snippet_responsibility"], [data-qa="vacancy-serp__vacancy_snippet_requirement"]',
      )
      company = ce?.textContent?.trim() || ''
      snippet = se?.textContent?.trim() || ''
    }
    out.push({
      title: title.trim(),
      url: full,
      company,
      snippet,
    })
  }

  document.querySelectorAll('[data-qa="vacancy-serp__vacancy"]').forEach((card) => {
    const a = card.querySelector<HTMLAnchorElement>(
      '[data-qa="serp-item__title"], a[href*="/vacancy/"]',
    )
    if (a) add(a.textContent || '', a.getAttribute('href'), card)
  })

  if (out.length === 0) {
    document.querySelectorAll('a[href*="/vacancy/"]').forEach((el) => {
      const a = el as HTMLAnchorElement
      const href = a.getAttribute('href') || ''
      if (!href.includes('/vacancy/') || href.includes('/vacancy/similar')) return
      const card =
        a.closest('[data-qa="vacancy-serp__vacancy"]') ||
        a.closest('li') ||
        a.parentElement
      add(a.textContent || '', href, card || undefined)
    })
  }

  return out.slice(0, maxResults)
}

/**
 * hh.ru da vakansiya qidirish — profildagi headline + skills asosida.
 * DOM dan bir martalik o‘qish (Playwright locator kutishlari «osilib» qolmasin).
 */
export async function searchHhJobs(query: string, maxResults = 15): Promise<{
  ok: boolean
  jobs: HhVacancy[]
  error?: string
}> {
  return withHhSessionLock(async () => {
    const session = await ensureHhPersistentSession()
    if (!session.ok) {
      return { ok: false, jobs: [], error: session.error }
    }
    const page = await getHhPage()
    if (!page) {
      return {
        ok: false,
        jobs: [],
        error:
          'hh.ru sahifasi ochilmadi — «hh.ru ga kirish» ni qayta bosing yoki brauzerda login tekshiring.',
      }
    }

    try {
      page.setDefaultTimeout(12_000)

      const searchUrl = `https://hh.ru/search/vacancy?text=${encodeURIComponent(query)}&area=97&search_field=name&search_field=company_name&search_field=description`

      await page.goto(searchUrl, {
        waitUntil: 'domcontentloaded',
        timeout: GOTO_MS,
      })
      await page.waitForTimeout(WAIT_AFTER_LOAD_MS)

      await page
        .waitForSelector(
          '[data-qa="vacancy-serp__vacancy"], a[data-qa="serp-item__title"], a[href*="/vacancy/"]',
          { timeout: 18_000 },
        )
        .catch(() => {
          /* bo‘sh ro‘yxat yoki boshqa layout — evaluate baribir urinadi */
        })

      const parsePromise = page.evaluate(scrapeVacanciesFromDom, maxResults)
      const jobs = await Promise.race([
        parsePromise,
        new Promise<HhVacancy[]>((_, rej) =>
          setTimeout(() => rej(new Error('Vakansiyalarni ajratish vaqti tugadi')), PARSE_MS),
        ),
      ])

      return { ok: true, jobs }
    } catch (e) {
      return {
        ok: false,
        jobs: [],
        error: e instanceof Error ? e.message : String(e),
      }
    } finally {
      try {
        page.setDefaultTimeout(30_000)
      } catch {
        /* ignore */
      }
    }
  })
}
