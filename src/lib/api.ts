export function getApiBase(): string {
  const u = import.meta.env.VITE_API_BASE_URL?.trim()
  return u || 'http://127.0.0.1:3001'
}

export interface AiStatusResponse {
  configured: boolean
  model: string
  provider?: string | null
}

export async function fetchHealth(): Promise<boolean> {
  try {
    const r = await fetch(`${getApiBase()}/health`, { method: 'GET' })
    return r.ok
  } catch {
    return false
  }
}

export async function fetchAiStatus(): Promise<AiStatusResponse> {
  const r = await fetch(`${getApiBase()}/api/ai/status`)
  if (!r.ok) throw new Error(`API: ${r.status}`)
  return (await r.json()) as AiStatusResponse
}

import type { UserProfile } from '@/types/profile'

export async function parseProfileFromTextApi(input: {
  rawText: string
}): Promise<UserProfile> {
  const r = await fetch(`${getApiBase()}/api/ai/parse-profile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = (await r.json()) as { profile?: UserProfile; error?: string }
  if (!r.ok) throw new Error(data.error || `So‘rov xatosi: ${r.status}`)
  if (!data.profile) throw new Error('Bo‘sh javob')
  return data.profile
}

export async function generateCvDraftApi(input: {
  profileJson: string
  jobDescription: string
  language?: string
}): Promise<string> {
  const token = await window.jobbot.getAuthToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(`${getApiBase()}/api/ai/cv-draft`, {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  })
  const data = (await r.json()) as { markdown?: string; error?: string }
  if (!r.ok) throw new Error(data.error || `API xato: ${r.status}`)
  if (!data.markdown) throw new Error('Bo‘sh javob')
  return data.markdown
}

export async function loginJobbotApi(
  login: string,
  password: string,
): Promise<{ token: string; user: { id: number; login: string; telegramId: string } }> {
  const r = await fetch(`${getApiBase()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login, password }),
  })
  const data = (await r.json()) as {
    token?: string
    user?: { id: number; login: string; telegramId: string }
    error?: string
  }
  if (!r.ok || !data.token || !data.user) {
    throw new Error(data.error || `Kirish xatosi (${r.status})`)
  }
  return { token: data.token, user: data.user }
}

export type ApplicationDto = {
  id: number
  jobTitle: string
  company: string
  site: string
  status: string
  appliedAt: string
}

export async function fetchApplicationsApi(): Promise<ApplicationDto[]> {
  const token = await window.jobbot.getAuthToken()
  if (!token) throw new Error('Avval tizimga kiring')
  const r = await fetch(`${getApiBase()}/api/applications`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  const data = (await r.json()) as { items?: ApplicationDto[]; error?: string }
  if (!r.ok) throw new Error(data.error || `API ${r.status}`)
  return data.items ?? []
}

export async function postApplicationApi(input: {
  jobTitle: string
  company: string
  site: string
  status?: string
}): Promise<void> {
  const token = await window.jobbot.getAuthToken()
  if (!token) return
  const r = await fetch(`${getApiBase()}/api/applications`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      jobTitle: input.jobTitle,
      company: input.company,
      site: input.site,
      status: input.status ?? 'submitted',
    }),
  })
  if (!r.ok) {
    const data = (await r.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error || `API ${r.status}`)
  }
}

export type AdminSummaryResponse = {
  usersTotal: number
  applicationsTotal: number
  latestUsers: Array<{
    id: number
    login: string
    telegram_id: string
    created_at: string
    referrals_count: number
  }>
  latestApplications: Array<{
    id: number
    user_id: number
    job_title: string
    company: string
    site: string
    status: string
    applied_at: string
  }>
  aiConfigured: boolean
  aiProvider: string | null
  aiModel: string | null
  backendTime: string
}

export async function fetchAdminSummaryApi(accessKey: string): Promise<AdminSummaryResponse> {
  const url = new URL(`${getApiBase()}/api/admin/summary`)
  url.searchParams.set('accessKey', accessKey)
  const response = await fetch(url.toString())
  const data = (await response.json()) as AdminSummaryResponse & { error?: string }
  if (!response.ok) {
    throw new Error(data.error || `Admin API ${response.status}`)
  }
  return data
}
