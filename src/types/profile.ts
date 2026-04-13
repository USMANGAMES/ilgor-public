export interface ExperienceRow {
  company: string
  role: string
  start: string
  end: string
  summary: string
}

export interface EducationRow {
  school: string
  degree: string
  field: string
  start: string
  end: string
}

export interface UserProfile {
  fullName: string
  phone: string
  headline: string
  location: string
  summary: string
  skills: string[]
  experience: ExperienceRow[]
  education: EducationRow[]
  links: { linkedin: string; github: string }
}

export function isProfileComplete(p: UserProfile): {
  complete: boolean
  missing: string[]
} {
  const missing: string[] = []
  if (!p.fullName.trim()) missing.push('Ism')
  if (!p.headline.trim()) missing.push('Lavozim / yo\'nalish')
  if (p.skills.length === 0) missing.push('Ko\'nikmalar')
  if (!p.summary.trim()) missing.push('O\'zingiz haqingizda')
  if (!p.experience.some((e) => e.company.trim() || e.role.trim()))
    missing.push('Tajriba')
  return { complete: missing.length === 0, missing }
}

/** hh.ru qidiruv: qisqa kalit so‘zlar aniqroq ishlaydi (uzun qatorlar natijani toraytiradi). */
const HH_QUERY_MAX_CHARS = 110

export function buildHhSearchQuery(p: UserProfile): {
  query: string
  tokens: string[]
} {
  const seen = new Set<string>()
  const tokens: string[] = []

  const add = (raw: string, maxWords: number) => {
    const value = raw.trim().replace(/\s+/g, ' ')
    if (!value) return
    const clipped = value
      .split(/\s+/)
      .slice(0, maxWords)
      .join(' ')
      .trim()
    const key = clipped.toLocaleLowerCase()
    if (!clipped || seen.has(key)) return
    seen.add(key)
    tokens.push(clipped)
  }

  add(p.headline, 4)

  for (const skill of p.skills.slice(0, 2)) {
    add(skill, 2)
  }

  if (tokens.length <= 1) {
    const role = p.experience.find((row) => row.role.trim())?.role
    if (role) add(role, 3)
  }

  if (tokens.length === 0 && p.summary.trim()) {
    const first = p.summary.split(/[,\n.]/)[0]?.trim() ?? ''
    add(first, 4)
  }

  let query = tokens.join(' ').trim()
  if (query.length > HH_QUERY_MAX_CHARS) {
    query = query.slice(0, HH_QUERY_MAX_CHARS).replace(/\s+\S*$/, '').trim()
  }

  return {
    query,
    tokens,
  }
}

export const emptyProfile = (): UserProfile => ({
  fullName: '',
  phone: '',
  headline: '',
  location: '',
  summary: '',
  skills: [],
  experience: [
    { company: '', role: '', start: '', end: '', summary: '' },
  ],
  education: [{ school: '', degree: '', field: '', start: '', end: '' }],
  links: { linkedin: '', github: '' },
})

function asStr(v: unknown): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v)
}

function asStrArr(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  return v.map((x) => asStr(x).trim()).filter(Boolean)
}

function mapExp(v: unknown): ExperienceRow[] {
  if (!Array.isArray(v)) return []
  return v.map((row) => {
    const r = row && typeof row === 'object' ? (row as Record<string, unknown>) : {}
    return {
      company: asStr(r.company),
      role: asStr(r.role),
      start: asStr(r.start),
      end: asStr(r.end),
      summary: asStr(r.summary),
    }
  })
}

function mapEdu(v: unknown): EducationRow[] {
  if (!Array.isArray(v)) return []
  return v.map((row) => {
    const r = row && typeof row === 'object' ? (row as Record<string, unknown>) : {}
    return {
      school: asStr(r.school),
      degree: asStr(r.degree),
      field: asStr(r.field),
      start: asStr(r.start),
      end: asStr(r.end),
    }
  })
}

/** Saqlangan JSON dan (eski email/imap kalitlari e’tiborsiz qoldiriladi) */
export function profileFromStoredJson(json: string): UserProfile {
  const base = emptyProfile()
  try {
    const raw = JSON.parse(json || '{}') as Record<string, unknown>
    const links =
      raw.links && typeof raw.links === 'object'
        ? (raw.links as Record<string, unknown>)
        : {}

    return {
      fullName: asStr(raw.fullName),
      phone: asStr(raw.phone),
      headline: asStr(raw.headline),
      location: asStr(raw.location),
      summary: asStr(raw.summary),
      skills: asStrArr(raw.skills),
      experience:
        mapExp(raw.experience).length > 0
          ? mapExp(raw.experience)
          : base.experience,
      education:
        mapEdu(raw.education).length > 0
          ? mapEdu(raw.education)
          : base.education,
      links: {
        linkedin: asStr(links.linkedin),
        github: asStr(links.github),
      },
    }
  } catch {
    return base
  }
}

export function profileToStoredJson(p: UserProfile): string {
  return JSON.stringify(p, null, 2)
}

/** AI dan kelgan qisman profilni mavjud forma bilan birlashtirish */
export function mergeAiProfile(
  current: UserProfile,
  partial: Partial<UserProfile> & {
    experience?: ExperienceRow[]
    education?: EducationRow[]
    skills?: string[]
    links?: Partial<UserProfile['links']>
  },
): UserProfile {
  const pick = (a: string, b?: string) => {
    const t = (b ?? '').trim()
    return t.length ? t : a
  }
  const skills =
    partial.skills && partial.skills.length > 0
      ? partial.skills.map((s) => s.trim()).filter(Boolean)
      : current.skills
  const experience =
    partial.experience && partial.experience.some((e) => e.company || e.role || e.summary)
      ? partial.experience
      : current.experience
  const education =
    partial.education &&
    partial.education.some((e) => e.school || e.degree || e.field)
      ? partial.education
      : current.education
  return {
    fullName: pick(current.fullName, partial.fullName),
    phone: pick(current.phone, partial.phone),
    headline: pick(current.headline, partial.headline),
    location: pick(current.location, partial.location),
    summary: pick(current.summary, partial.summary),
    skills,
    experience,
    education,
    links: {
      linkedin: pick(current.links.linkedin, partial.links?.linkedin),
      github: pick(current.links.github, partial.links?.github),
    },
  }
}
