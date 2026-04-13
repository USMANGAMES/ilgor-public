import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  LogIn,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAgentLock } from '@/context/AgentLockContext'
import { useAppLocale } from '@/context/AppLocale'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { postApplicationApi } from '@/lib/api'
import type {
  HhApplyResult,
  HhResumeMorningReview,
  HhVacancy,
  JobbotSiteInfo,
} from '@/types/jobbot'
import {
  buildHhSearchQuery,
  isProfileComplete,
  profileFromStoredJson,
} from '@/types/profile'

function statusTone(s: string): 'success' | 'warn' | 'accent' | 'neutral' {
  if (s === 'connected') return 'success'
  if (s === 'error') return 'warn'
  if (s === 'pending') return 'accent'
  return 'neutral'
}

function statusLabel(
  s: string,
  sites: {
    statusDisconnected: string
    statusPending: string
    statusConnected: string
    statusError: string
  },
): string {
  const map: Record<string, string> = {
    disconnected: sites.statusDisconnected,
    pending: sites.statusPending,
    connected: sites.statusConnected,
    error: sites.statusError,
  }
  return map[s] || s
}

const HH_RESUME_REVIEW_TS_KEY = 'jobbot_hh_resume_review_ts'

export function SitesPage() {
  const { t } = useAppLocale()
  const { setAgentLock } = useAgentLock()
  const [sites, setSites] = useState<JobbotSiteInfo[]>([])
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginMsg, setLoginMsg] = useState<string | null>(null)
  const [loginErr, setLoginErr] = useState<string | null>(null)

  const [profileOk, setProfileOk] = useState(true)
  const [profileMissing, setProfileMissing] = useState<string[]>([])

  const [searchBusy, setSearchBusy] = useState(false)
  const [jobs, setJobs] = useState<HhVacancy[]>([])
  const [selectedJobUrls, setSelectedJobUrls] = useState<string[]>([])
  const [searchErr, setSearchErr] = useState<string | null>(null)
  const [searchInfo, setSearchInfo] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const [applyBusy, setApplyBusy] = useState(false)
  const [applyResults, setApplyResults] = useState<HhApplyResult[]>([])
  const [applyMsg, setApplyMsg] = useState<string | null>(null)
  const [applyErr, setApplyErr] = useState<string | null>(null)

  const [hhResumeReview, setHhResumeReview] =
    useState<HhResumeMorningReview | null>(null)
  const [resumeReviewBusy, setResumeReviewBusy] = useState(false)
  const [resumeReviewErr, setResumeReviewErr] = useState<string | null>(null)
  const [resumeEditorBusy, setResumeEditorBusy] = useState(false)
  const [resumeAutofillBusy, setResumeAutofillBusy] = useState(false)
  const [resumeAutofillInfo, setResumeAutofillInfo] = useState<{
    ok: boolean
    text: string
  } | null>(null)
  const [sendReviewToTelegram, setSendReviewToTelegram] = useState(false)
  const [needsDailyHhReview, setNeedsDailyHhReview] = useState(false)

  const refreshSites = useCallback(async () => {
    try {
      const list = await window.jobbot.getSites()
      setSites(list)
    } catch {
      setSites([])
    }
  }, [])

  useEffect(() => {
    void refreshSites()
    void checkProfile()
    try {
      const ts = localStorage.getItem(HH_RESUME_REVIEW_TS_KEY)
      if (!ts) {
        setNeedsDailyHhReview(true)
        return
      }
      const last = parseInt(ts, 10)
      const age = Date.now() - last
      setNeedsDailyHhReview(Number.isNaN(age) || age > 24 * 60 * 60 * 1000)
    } catch {
      setNeedsDailyHhReview(true)
    }
  }, [refreshSites])

  useEffect(() => {
    if (applyBusy) setAgentLock('apply')
    else if (resumeAutofillBusy) setAgentLock('resume')
    else setAgentLock('idle')
    return () => setAgentLock('idle')
  }, [applyBusy, resumeAutofillBusy, setAgentLock])

  async function checkProfile() {
    try {
      const raw = await window.jobbot.getProfile()
      const profile = profileFromStoredJson(raw || '{}')
      const check = isProfileComplete(profile)
      setProfileOk(check.complete)
      setProfileMissing(check.missing)
    } catch {
      setProfileOk(false)
      setProfileMissing(['Profil yuklanmadi'])
    }
  }

  function replaceSelection(list: HhVacancy[]) {
    setSelectedJobUrls(list.map((job) => job.url))
  }

  function toggleJob(url: string) {
    setSelectedJobUrls((current) =>
      current.includes(url)
        ? current.filter((item) => item !== url)
        : [...current, url],
    )
  }

  const runApplyForJobs = useCallback(
    async (list: HhVacancy[]) => {
      if (list.length === 0) return
      setApplyErr(null)
      setApplyMsg(null)
      setApplyResults([])
      setApplyBusy(true)
      try {
        const result = await window.jobbot.hhApplyJobs({ jobs: list })
        if (result.ok) {
          setApplyResults(result.results)
          const okCount = result.results.filter((item) => item.ok).length
          setApplyMsg(
            `${okCount} / ${result.results.length} vakansiyaga topshirildi. Topshirishdan oldin hh.ru rezyume AI bilan yangilandi, keyin review qilindi va shundan so‘ng vakansiyalarga ariza yuborildi.`,
          )
          for (const row of result.results) {
            if (!row.ok) continue
            try {
              await postApplicationApi({
                jobTitle: row.title,
                company: '-',
                site: 'hh.ru',
                status: 'submitted',
              })
            } catch {
              /* ignore */
            }
          }
        } else {
          setApplyErr(result.error || 'Topshirishda xato')
        }
      } catch (e) {
        setApplyErr(e instanceof Error ? e.message : 'Topshirishda xato')
      } finally {
        setApplyBusy(false)
        await refreshSites()
      }
    },
    [refreshSites],
  )

  async function handleBrowserLogin() {
    setLoginMsg(null)
    setLoginErr(null)
    setSearchInfo(null)
    setLoginBusy(true)
    try {
      const result = await window.jobbot.hhBrowserLogin()
      await refreshSites()
      if (result.ok) {
        setLoginMsg(result.message || 'hh.ru ga kirish tasdiqlandi.')
        setSearchInfo(
          'Sessiya tayyor. Endi vakansiyalarni qidiring, ro‘yxatni tekshirib chiqing va keyin agentni ishga tushiring.',
        )
      } else {
        setLoginErr(result.error || 'Kirish muvaffaqiyatsiz')
      }
    } catch (e) {
      setLoginErr(e instanceof Error ? e.message : 'Kirishda xato')
      await refreshSites()
    } finally {
      setLoginBusy(false)
    }
  }

  async function handleSearch() {
    setSearchErr(null)
    setSearchInfo(null)
    setApplyErr(null)
    setJobs([])
    setSelectedJobUrls([])
    setSearchBusy(true)
    try {
      const raw = await window.jobbot.getProfile()
      const profile = profileFromStoredJson(raw || '{}')
      const built = buildHhSearchQuery(profile)

      if (!built.query.trim()) {
        setSearchErr(
          "Profilda lavozim yoki ko'nikmalar yo'q. Avval profilni to'ldiring.",
        )
        return
      }

      setSearchQuery(built.query)
      const result = await window.jobbot.hhSearchJobs({
        query: built.query,
        maxResults: 15,
      })

      if (!result.ok) {
        setSearchErr(result.error || 'Qidiruvda xato')
        return
      }

      setJobs(result.jobs)
      replaceSelection(result.jobs)

      if (result.jobs.length === 0) {
        setSearchErr(
          "Vakansiya topilmadi. Profil sarlavhasi yoki ko'nikmalarini aniqlashtirib ko'ring.",
        )
        return
      }

      setSearchInfo(
        `${result.jobs.length} ta vakansiya topildi. Tanlangan joylarni ko‘rib chiqing va keyin topshirishni boshlang.`,
      )
    } catch (e) {
      setSearchErr(e instanceof Error ? e.message : 'Qidiruvda xato')
    } finally {
      setSearchBusy(false)
    }
  }

  async function handleApplySelected() {
    const selected = jobs.filter((job) => selectedJobUrls.includes(job.url))
    if (selected.length === 0) {
      setApplyErr('Kamida bitta vakansiyani tanlang.')
      return
    }
    await runApplyForJobs(selected)
  }

  async function handleOpenHhResumeEditor() {
    setResumeReviewErr(null)
    setResumeEditorBusy(true)
    try {
      const result = await window.jobbot.hhOpenResumeEditor()
      if (!result.ok) {
        setResumeReviewErr(result.error || 'Rezyume sahifasi ochilmadi')
      }
    } catch (e) {
      setResumeReviewErr(e instanceof Error ? e.message : 'Xato')
    } finally {
      setResumeEditorBusy(false)
    }
  }

  async function handleHhResumeAutofill() {
    setResumeReviewErr(null)
    setResumeAutofillInfo(null)
    setResumeAutofillBusy(true)
    try {
      const result = await window.jobbot.hhAutofillResume()
      const filledRu: Record<string, string> = {
        resumeTitle: 'rezyume nomi',
        about: '«O‘zim haqimda»',
        skills: 'ko‘nikmalar',
      }
      const filledLabel =
        result.filled.length > 0
          ? result.filled.map((key) => filledRu[key] ?? key).join(', ')
          : 'hech narsa'

      if (result.ok) {
        setResumeAutofillInfo({
          ok: true,
          text: `Brauzerda birinchi rezyume yangilandi va saqlandi: ${filledLabel}. Natijani hh.ru da tekshiring.`,
        })
        try {
          localStorage.setItem(HH_RESUME_REVIEW_TS_KEY, String(Date.now()))
        } catch {
          /* ignore */
        }
        setNeedsDailyHhReview(false)
      } else {
        const extra =
          result.filled.length > 0 ? ` To‘ldirilgan: ${filledLabel}.` : ''
        setResumeAutofillInfo({
          ok: false,
          text: `${result.error || "Avtomatik to'ldirish muvaffaqiyatsiz"}.${extra}`,
        })
      }
    } catch (e) {
      setResumeAutofillInfo({
        ok: false,
        text: e instanceof Error ? e.message : 'Xato',
      })
    } finally {
      setResumeAutofillBusy(false)
    }
  }

  async function handleHhResumeMorningReview() {
    setResumeReviewErr(null)
    setResumeReviewBusy(true)
    try {
      const result = await window.jobbot.hhResumeMorningReview({
        sendTelegram: sendReviewToTelegram,
      })
      if (result.ok && result.review) {
        setHhResumeReview(result.review)
        try {
          localStorage.setItem(HH_RESUME_REVIEW_TS_KEY, String(Date.now()))
        } catch {
          /* ignore */
        }
        setNeedsDailyHhReview(false)
      } else {
        setResumeReviewErr(result.error || 'AI tekshiruv muvaffaqiyatsiz')
      }
    } catch (e) {
      setResumeReviewErr(e instanceof Error ? e.message : 'Xato')
    } finally {
      setResumeReviewBusy(false)
    }
  }

  const hh = sites.find((site) => site.id === 'hh')
  const hhConnected = hh?.status === 'connected'

  return (
    <div className="space-y-8">
      <PageHeader
        title={t.sites.pageTitle}
        description={t.sites.pageDesc}
        action={
          <Button
            variant="secondary"
            type="button"
            onClick={() => void refreshSites()}
          >
            <RefreshCw className="h-4 w-4" />
            {t.sites.refresh}
          </Button>
        }
      />

      {!profileOk && (
        <Card className="border-amber-200 bg-amber-50/90 !p-4">
          <p className="text-sm text-amber-800">
            <strong>{t.sites.profileIncompleteTitle}</strong> {profileMissing.join(', ')}.{' '}
            <Link to="/profile" className="text-blue-600 underline">
              {t.sites.profileGo}
            </Link>{' '}
            {t.sites.profileHintEnd}
          </p>
        </Card>
      )}

      <Card className="border-indigo-500/20 bg-gradient-to-br from-indigo-950/30 to-slate-900/80 !p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge tone={hh ? statusTone(hh.status) : 'neutral'}>
              {hh ? statusLabel(hh.status, t.sites) : '-'}
            </Badge>
            <h2 className="mt-3 text-xl font-semibold text-slate-900">
              {t.sites.hhTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              {t.sites.hhIntro}
            </p>
            {hh?.note && (
              <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                {hh.note}
              </p>
            )}
          </div>
          <a
            href="https://hh.ru/account/signup"
            className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            {t.sites.hhSignup} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            disabled={loginBusy}
            onClick={() => void handleBrowserLogin()}
            className="!px-6"
          >
            {loginBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t.sites.loginOpening}
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                {t.sites.loginBrowser}
              </>
            )}
          </Button>

          {hhConnected && (
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={searchBusy || applyBusy || !profileOk}
                onClick={() => void handleSearch()}
                className="!px-6"
              >
                {searchBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t.sites.searching}
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    {t.sites.searchJobs}
                  </>
                )}
              </Button>

              {jobs.length > 0 && (
                <Button
                  type="button"
                  disabled={applyBusy || searchBusy}
                  onClick={() => void handleApplySelected()}
                  className="!px-6"
                >
                  {applyBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {t.sites.applying}
                    </>
                  ) : (
                    <>
                      <Bot className="h-4 w-4" />
                      {t.sites.applySelected} ({selectedJobUrls.length})
                    </>
                  )}
                </Button>
              )}
            </>
          )}
        </div>

        {searchQuery && (
          <p className="mt-3 text-xs text-slate-600">
            {t.sites.searchQueryLabel}{' '}
            <span className="text-slate-500">{searchQuery}</span>
          </p>
        )}
        {searchInfo && (
          <p className="mt-3 text-xs text-blue-700/90" role="status">
            {searchInfo}
          </p>
        )}

        <div
          className={`mt-6 rounded-xl border p-4 ${
            needsDailyHhReview
              ? 'border-blue-200 bg-blue-50/90'
              : 'border-white/80 bg-white/70'
          }`}
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <FileText className="h-4 w-4 shrink-0 text-blue-600" />
            {t.sites.resumeSectionTitle}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {t.sites.resumeSectionBody}
          </p>
          {needsDailyHhReview && (
            <p className="mt-2 text-xs text-blue-700/90">{t.sites.resumeReminder}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={resumeEditorBusy}
              onClick={() => void handleOpenHhResumeEditor()}
              className="!text-xs"
            >
              {resumeEditorBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t.sites.editorOpening}
                </>
              ) : (
                <>
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.sites.openEditor}
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              title={
                !hhConnected
                  ? t.sites.autofillNeedHh
                  : !profileOk
                    ? t.sites.autofillNeedProfile
                    : undefined
              }
              disabled={
                resumeAutofillBusy ||
                resumeReviewBusy ||
                resumeEditorBusy ||
                !hhConnected
              }
              onClick={() => void handleHhResumeAutofill()}
              className="!text-xs"
            >
              {resumeAutofillBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t.sites.autofillBusy}
                </>
              ) : (
                <>
                  <Bot className="h-3.5 w-3.5" />
                  {t.sites.autofill}
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={resumeReviewBusy || !profileOk}
              onClick={() => void handleHhResumeMorningReview()}
              className="!text-xs"
            >
              {resumeReviewBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t.sites.morningBusy}
                </>
              ) : (
                t.sites.morningReview
              )}
            </Button>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-500">
              <input
                type="checkbox"
                className="rounded border-white/20 bg-white/5"
                checked={sendReviewToTelegram}
                onChange={(e) => setSendReviewToTelegram(e.target.checked)}
              />
              {t.sites.telegramCheckbox}
            </label>
            <Link to="/profile" className="text-xs text-blue-600 hover:underline">
              {t.sites.jobbotProfileLink}
            </Link>
          </div>
          {resumeReviewErr && (
            <p className="mt-3 text-xs text-red-300" role="alert">
              {resumeReviewErr}
            </p>
          )}
          {resumeAutofillInfo && (
            <p
              className={`mt-3 text-xs leading-relaxed ${
                resumeAutofillInfo.ok ? 'text-emerald-700' : 'text-amber-800'
              }`}
              role="status"
            >
              {resumeAutofillInfo.text}
            </p>
          )}
          {hhResumeReview && (
            <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 text-xs leading-relaxed">
              <p className="text-slate-700">{hhResumeReview.morningBriefingUz}</p>
              <div>
                <p className="font-medium text-slate-900">{t.sites.hhEditorListTitle}</p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-slate-600">
                  {hhResumeReview.hhEditorStepsRu.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ol>
              </div>
              <div>
                <p className="font-medium text-slate-900">{t.sites.jobbotSyncTitle}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-600">
                  {hhResumeReview.syncJobBotProfileUz.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              </div>
              <p className="rounded-lg border border-white/80 bg-slate-50/90 px-3 py-2 text-slate-700">
                <span className="text-slate-500">{t.sites.suggestedTitleLabel}</span>{' '}
                {hhResumeReview.suggestedResumeTitleRu}
              </p>
            </div>
          )}
        </div>

        {loginErr && (
          <p
            className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {loginErr}
          </p>
        )}
        {loginMsg && (
          <p
            className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
            role="status"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {loginMsg}
          </p>
        )}
        {searchErr && (
          <p
            className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {searchErr}
          </p>
        )}
        {applyBusy && (
          <p className="mt-3 flex items-center gap-2 text-sm text-blue-700/90" role="status">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            {t.sites.applyProgressLine}
          </p>
        )}
      </Card>

      {jobs.length > 0 && (
        <Card className="!p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              {t.sites.jobsFoundTitle} ({jobs.length})
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span>
                {t.sites.selectedCount} {selectedJobUrls.length}
              </span>
              <button
                type="button"
                onClick={() => replaceSelection(jobs)}
                className="text-blue-600 hover:underline"
              >
                {t.sites.selectAll}
              </button>
              <button
                type="button"
                onClick={() => setSelectedJobUrls([])}
                className="text-slate-500 hover:text-slate-900"
              >
                {t.sites.clearSelection}
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {jobs.map((job) => {
              const result = applyResults.find((item) => item.url === job.url)
              return (
                <div
                  key={job.url}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-white/80 bg-white/70 p-4"
                >
                  <label className="mt-0.5 flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedJobUrls.includes(job.url)}
                      onChange={() => toggleJob(job.url)}
                      className="h-4 w-4 rounded border-white/20 bg-white/5"
                    />
                  </label>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">{job.title}</p>
                    <p className="text-xs text-slate-500">{job.company}</p>
                    {job.snippet && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 line-clamp-2">
                        {job.snippet}
                      </p>
                    )}
                    {result && (
                      <p
                        className={`mt-1 text-xs ${
                          result.ok ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {result.ok
                          ? t.sites.appliedOk
                          : result.error || t.sites.applyErrorGeneric}
                      </p>
                    )}
                  </div>
                  <a
                    href={job.url}
                    className="shrink-0 text-xs text-blue-600 hover:underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {applyMsg && (
        <Card className="border-emerald-200 bg-emerald-50/90 !p-4">
          <p className="flex items-start gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            {applyMsg}
          </p>
        </Card>
      )}
      {applyErr && (
        <Card className="border-red-200 bg-red-50/90 !p-4">
          <p className="flex items-start gap-2 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {applyErr}
          </p>
        </Card>
      )}

      <div>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          {t.sites.otherPlatformsTitle}
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sites
            .filter((site) => site.id !== 'hh')
            .map((site) => (
              <Card key={site.id} className="!p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50">
                    <Link2 className="h-5 w-5 text-blue-600" />
                  </div>
                  <Badge tone={statusTone(site.status)}>
                    {statusLabel(site.status, t.sites)}
                  </Badge>
                </div>
                <h3 className="mt-3 font-semibold text-slate-900">{site.name}</h3>
                <p className="text-xs text-slate-500">{site.region}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  {site.blurb}
                </p>
                <a
                  href={site.url}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t.sites.goToSite} <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </Card>
            ))}
        </div>
      </div>
    </div>
  )
}
