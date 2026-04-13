import { ensureHhPersistentSession, getHhPage } from './hhBrowserLogin'
import { HH_MY_RESUMES_URL } from './hhUrls'

/**
 * Foydalanuvchini hh.ru da o‘z rezyumelarini tahrirlash sahifasiga olib boradi.
 * Eski rezyume HH da — shu yerda yangilash kerak; Job Hunter Global profili alohida.
 */
export async function openHhResumeEditorPage(): Promise<{
  ok: boolean
  error?: string
}> {
  const session = await ensureHhPersistentSession()
  if (!session.ok) {
    return { ok: false, error: session.error }
  }
  const page = await getHhPage()
  if (!page) {
    return {
      ok: false,
      error:
        'hh.ru sahifasi ochilmadi — avval «hh.ru ga kirish» orqali brauzerda kiring.',
    }
  }
  try {
    await page.goto(HH_MY_RESUMES_URL, {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    })
    return { ok: true }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    return { ok: false, error: msg }
  }
}
