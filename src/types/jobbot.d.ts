import type { UserProfile } from './profile'

export interface JobbotSiteInfo {
  id: string
  name: string
  region: string
  url: string
  blurb: string
  automation: 'full' | 'partial' | 'planned'
  status: string
  note: string | null
}

export interface HhVacancy {
  title: string
  company: string
  url: string
  snippet: string
}

export interface HhApplyResult {
  url: string
  title: string
  ok: boolean
  error?: string
}

/** HeadHunter: topshirishdan oldin rezyume + Job Hunter Global profil rejasi (AI) */
export interface HhResumeMorningReview {
  hhEditorStepsRu: string[]
  syncJobBotProfileUz: string[]
  suggestedResumeTitleRu: string
  morningBriefingUz: string
  telegramSummary: string
}

export interface JobBotAPI {
  getVersion: () => Promise<string>
  getAuthToken: () => Promise<string | null>
  getAuthLogin: () => Promise<string | null>
  setAuth: (payload: { token: string; login?: string }) => Promise<boolean>
  clearAuth: () => Promise<boolean>
  getProfile: () => Promise<string>
  saveProfile: (json: string) => Promise<boolean>
  parseProfileText: (rawText: string) => Promise<UserProfile>
  getSites: () => Promise<JobbotSiteInfo[]>
  setSiteStatus: (
    id: string,
    status: string,
    note?: string | null,
  ) => Promise<boolean>
  hhBrowserLogin: () => Promise<{
    ok: boolean
    error?: string
    message?: string
  }>
  hhSearchJobs: (payload: {
    query: string
    maxResults?: number
  }) => Promise<{
    ok: boolean
    jobs: HhVacancy[]
    error?: string
  }>
  hhApplyJobs: (payload: {
    jobs: { url: string; title: string; snippet: string }[]
  }) => Promise<{
    ok: boolean
    results: HhApplyResult[]
    error?: string
  }>
  hhOpenResumeEditor: () => Promise<{ ok: boolean; error?: string }>
  hhAutofillResume: () => Promise<{
    ok: boolean
    filled: string[]
    error?: string
  }>
  hhResumeMorningReview: (opts?: {
    sendTelegram?: boolean
  }) => Promise<{
    ok: boolean
    review?: HhResumeMorningReview
    error?: string
  }>
  hhSessionStatus: () => Promise<{
    connected: boolean
    note: string
    pageUrl?: string
  }>
  desktopAgentStart: (payload: {
    goal: string
    maxSteps?: number
  }) => Promise<{
    ok: boolean
    error?: string
  }>
  desktopAgentStop: () => Promise<{
    ok: boolean
  }>
  desktopAgentStatus: () => Promise<{
    running: boolean
    goal: string
    stepIndex: number
    maxSteps: number
    lastMessage: string
    stopRequested: boolean
  }>
  getTelegramBotLink: () => Promise<string>
  openExternal: (url: string) => Promise<boolean>
}
