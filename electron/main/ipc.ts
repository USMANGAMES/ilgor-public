import { ipcMain, app, shell } from 'electron'
import { getApiBaseMain } from './apiBase'
import { clearAuth, getAuthLogin, getAuthToken, setAuth } from './authStore'
import {
  getProfileJson,
  saveProfileJson,
  getSiteRow,
  setSiteRow,
  type SiteRowStatus,
} from './db'
import { openHhBrowserLogin, peekHhSession } from './hhBrowserLogin'
import { searchHhJobs } from './hhJobSearch'
import { applyToHhJobs } from './hhApplyJob'
import { openHhResumeEditorPage } from './hhResumeEditor'
import { autofillHhResumeFromProfile } from './hhResumeAutofill'
import { SITES_CATALOG } from './sitesCatalog'
import { resolveTelegramBotWebLink } from './telegramBotLink'
import {
  getDesktopAgentState,
  requestDesktopAgentStop,
  startDesktopAgent,
} from './desktopAgent'

async function notifyTelegram(
  type: string,
  message: string,
  url?: string,
): Promise<void> {
  try {
    const token = getAuthToken()
    if (!token) return
    const api = getApiBaseMain()
    await fetch(`${api}/api/bot/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ type, message, url }),
    })
  } catch {
    /* best effort */
  }
}

async function notifyProfileHhAudit(profileJson: string): Promise<void> {
  try {
    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/profile-hh-audit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileJson }),
    })
    if (!r.ok) return
    const data = (await r.json()) as { telegramSummary?: string }
    const msg = data.telegramSummary?.trim()
    if (msg) await notifyTelegram('profile_hh_audit', msg)
  } catch {
    /* best effort */
  }
}

export function registerIpcHandlers(): void {
  ipcMain.handle('jobbot:get-version', () => app.getVersion())

  ipcMain.handle('jobbot:get-telegram-bot-link', () => resolveTelegramBotWebLink())

  ipcMain.handle('jobbot:open-external', async (_, target: unknown) => {
    const url = typeof target === 'string' ? target.trim() : ''
    if (!/^https?:\/\//i.test(url)) {
      throw new Error('Faqat tashqi web link ochiladi')
    }
    await shell.openExternal(url)
    return true
  })

  ipcMain.handle('jobbot:get-auth-token', () => getAuthToken())

  ipcMain.handle('jobbot:get-auth-login', () => getAuthLogin())

  ipcMain.handle('jobbot:set-auth', (_, payload: unknown) => {
    const p = payload as { token?: string; login?: string }
    if (typeof p.token !== 'string' || !p.token.trim()) {
      throw new Error('Token kerak')
    }
    setAuth({
      token: p.token.trim(),
      login: typeof p.login === 'string' ? p.login : undefined,
    })
    return true
  })

  ipcMain.handle('jobbot:clear-auth', () => {
    clearAuth()
    return true
  })

  ipcMain.handle('jobbot:get-profile', () => getProfileJson())

  ipcMain.handle('jobbot:get-sites', async () => {
    const hhSession = await peekHhSession()

    return SITES_CATALOG.map((s) => {
      const row = getSiteRow(s.id)
      return {
        ...s,
        status:
          s.id === 'hh'
            ? hhSession.connected
              ? 'connected'
              : 'disconnected'
            : row.status,
        note: s.id === 'hh' ? hhSession.note : row.note,
      }
    })
  })

  ipcMain.handle('jobbot:hh-session-status', async () => {
    return peekHhSession()
  })

  ipcMain.handle(
    'jobbot:set-site-status',
    (_, id: unknown, status: unknown, note: unknown) => {
      if (typeof id !== 'string' || typeof status !== 'string') {
        throw new Error('Noto\'g\'ri parametrlar')
      }
      const n =
        note === undefined || note === null || note === ''
          ? null
          : String(note)
      setSiteRow(id, status as SiteRowStatus, n)
      return true
    },
  )

  ipcMain.handle('jobbot:hh-browser-login', async () => {
    setSiteRow('hh', 'pending', 'Brauzer ochilmoqda…')
    const r = await openHhBrowserLogin()
    if (r.ok) {
      setSiteRow('hh', 'connected', 'hh.ru ga kirish tasdiqlandi')
    } else {
      setSiteRow('hh', 'error', r.error ?? 'Xato')
    }
    return r
  })

  ipcMain.handle('jobbot:hh-open-resume-editor', async () => {
    return openHhResumeEditorPage()
  })

  ipcMain.handle('jobbot:hh-autofill-resume', async () => {
    const profileJson = getProfileJson()?.trim() ?? ''
    if (!profileJson || profileJson === '{}') {
      return {
        ok: false,
        filled: [] as string[],
        error:
          'Profil bo‘sh yoki saqlanmagan. Avval «Profil» bo‘limida ma’lumotlarni kiriting va saqlang.',
      }
    }
    return autofillHhResumeFromProfile(profileJson)
  })

  ipcMain.handle('jobbot:hh-resume-morning-review', async (_, payload: unknown) => {
    const sendTelegram =
      payload &&
      typeof payload === 'object' &&
      (payload as { sendTelegram?: boolean }).sendTelegram === true
    const profileJson = getProfileJson()
    try {
      const api = getApiBaseMain()
      const r = await fetch(`${api}/api/ai/hh-resume-morning-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileJson }),
      })
      let data: Record<string, unknown> = {}
      try {
        data = (await r.json()) as Record<string, unknown>
      } catch {
        return { ok: false, error: 'Server javobini o‘qib bo‘lmadi' }
      }
      if (!r.ok) {
        return {
          ok: false,
          error: typeof data.error === 'string' ? data.error : `Server ${r.status}`,
        }
      }
      const review = {
        hhEditorStepsRu: Array.isArray(data.hhEditorStepsRu)
          ? (data.hhEditorStepsRu as unknown[]).map((x) => String(x))
          : [],
        syncJobBotProfileUz: Array.isArray(data.syncJobBotProfileUz)
          ? (data.syncJobBotProfileUz as unknown[]).map((x) => String(x))
          : [],
        suggestedResumeTitleRu: String(data.suggestedResumeTitleRu ?? ''),
        morningBriefingUz: String(data.morningBriefingUz ?? ''),
        telegramSummary: String(data.telegramSummary ?? ''),
      }
      if (sendTelegram && review.telegramSummary.trim()) {
        void notifyTelegram('hh_resume_review', review.telegramSummary.trim())
      }
      return { ok: true, review }
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : 'Xato',
      }
    }
  })

  ipcMain.handle('jobbot:hh-search-jobs', async (_, payload: unknown) => {
    const p = payload as { query?: string; maxResults?: number }
    const query = typeof p.query === 'string' ? p.query.trim() : ''
    if (!query) {
      return { ok: false, jobs: [], error: 'Qidiruv so\'rovi bo\'sh' }
    }
    return searchHhJobs(query, p.maxResults ?? 15)
  })

  ipcMain.handle('jobbot:hh-apply-jobs', async (ev, payload: unknown) => {
    const p = payload as {
      jobs?: { url: string; title: string; snippet: string }[]
    }
    const jobs = Array.isArray(p.jobs) ? p.jobs : []
    if (jobs.length === 0) {
      return { ok: false, results: [], error: 'Vakansiya ro\'yxati bo\'sh' }
    }
    const profileJson = getProfileJson()

    const resumeAutofill = await autofillHhResumeFromProfile(profileJson)
    if (!resumeAutofill.ok) {
      return {
        ok: false,
        results: [],
        error:
          resumeAutofill.error ||
          'Topshirishdan oldin hh.ru rezyumesini avtomatik yangilab bo‘lmadi.',
      }
    }

    try {
      const api = getApiBaseMain()
      const reviewResponse = await fetch(`${api}/api/ai/hh-resume-morning-review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileJson }),
      })
      if (reviewResponse.ok) {
        const review = (await reviewResponse.json()) as { telegramSummary?: string }
        if (review.telegramSummary?.trim()) {
          void notifyTelegram('hh_resume_review', review.telegramSummary.trim())
        }
      }
    } catch {
      /* review best effort */
    }

    const r = await applyToHhJobs(jobs, profileJson, (result, idx, total) => {
      if (result.ok) {
        void notifyTelegram(
          'job_applied',
          `hh.ru da topshirildi: ${result.title}`,
          result.url,
        )
      }
      ev.sender.send('jobbot:hh-apply-progress', {
        result,
        index: idx,
        total,
      })
    })

    if (r.ok && r.results.some((x) => x.ok)) {
      void notifyProfileHhAudit(profileJson)
    }

    return r
  })

  ipcMain.handle('jobbot:parse-profile-text', async (_, rawText: unknown) => {
    if (typeof rawText !== 'string' || !rawText.trim()) {
      throw new Error('Avval matn kiriting')
    }
    const api = getApiBaseMain()
    const r = await fetch(`${api}/api/ai/parse-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText: rawText.trim() }),
    })
    let data: { profile?: unknown; error?: string } = {}
    try {
      data = (await r.json()) as { profile?: unknown; error?: string }
    } catch {
      throw new Error(
        'Server javob bermadi. Dastur to\'liq ishga tushganini tekshiring.',
      )
    }
    if (!r.ok) {
      throw new Error(data.error || `Server xatosi (${r.status})`)
    }
    if (!data.profile || typeof data.profile !== 'object') {
      throw new Error('AI profil ma\'lumotini qaytarmadi')
    }
    return data.profile
  })

  ipcMain.handle('jobbot:save-profile', async (_, json: string) => {
    if (typeof json !== 'string') throw new Error('Noto\'g\'ri profil')
    try {
      JSON.parse(json)
    } catch {
      throw new Error('JSON noto\'g\'ri')
    }
    saveProfileJson(json)
    void notifyTelegram('profile_updated', 'Profil yangilandi (desktop).')
    return true
  })

  ipcMain.handle('jobbot:desktop-agent-start', async (ev, payload: unknown) => {
    const p = payload as { goal?: string; maxSteps?: number }
    const goal = typeof p.goal === 'string' ? p.goal.trim() : ''
    if (!goal) {
      return { ok: false, error: 'Goal bo‘sh' }
    }
    const maxSteps =
      typeof p.maxSteps === 'number' && Number.isFinite(p.maxSteps)
        ? Math.max(1, Math.min(40, Math.round(p.maxSteps)))
        : 12
    return startDesktopAgent(goal, maxSteps, ev.sender)
  })

  ipcMain.handle('jobbot:desktop-agent-stop', () => {
    requestDesktopAgentStop()
    return { ok: true }
  })

  ipcMain.handle('jobbot:desktop-agent-status', () => {
    return getDesktopAgentState()
  })
}
