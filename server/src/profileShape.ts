/** Foydalanuvchi profili — client bilan mos JSON shakl */

export interface UserProfileDTO {
  fullName: string
  email: string
  phone: string
  headline: string
  location: string
  summary: string
  skills: string[]
  experience: Array<{
    company: string
    role: string
    start: string
    end: string
    summary: string
  }>
  education: Array<{
    school: string
    degree: string
    field: string
    start: string
    end: string
  }>
  links: { linkedin: string; github: string }
}

function asStr(v: unknown): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v)
}

function asStrArr(v: unknown): string[] {
  if (typeof v === 'string') {
    return v
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  if (!Array.isArray(v)) return []
  return v.map((x) => asStr(x).trim()).filter(Boolean)
}

function asObjArray<T>(
  v: unknown,
  mapRow: (row: Record<string, unknown>) => T,
): T[] {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    return [mapRow(v as Record<string, unknown>)]
  }
  if (!Array.isArray(v)) return []
  return v.map((row) =>
    row && typeof row === 'object'
      ? mapRow(row as Record<string, unknown>)
      : mapRow({}),
  )
}

export function normalizeUserProfileDTO(raw: unknown): UserProfileDTO {
  const base: UserProfileDTO = {
    fullName: '',
    email: '',
    phone: '',
    headline: '',
    location: '',
    summary: '',
    skills: [],
    experience: [],
    education: [],
    links: { linkedin: '', github: '' },
  }
  if (!raw || typeof raw !== 'object') return base
  const o = raw as Record<string, unknown>
  const links =
    o.links && typeof o.links === 'object' ? (o.links as Record<string, unknown>) : {}

  const mapExp = (r: Record<string, unknown>) => ({
    company: asStr(r.company),
    role: asStr(r.role),
    start: asStr(r.start),
    end: asStr(r.end),
    summary: asStr(r.summary),
  })
  const experience = asObjArray(o.experience, mapExp)

  const mapEdu = (r: Record<string, unknown>) => ({
    school: asStr(r.school),
    degree: asStr(r.degree),
    field: asStr(r.field),
    start: asStr(r.start),
    end: asStr(r.end),
  })
  const education = asObjArray(o.education, mapEdu)

  return {
    fullName: asStr(o.fullName),
    email: asStr(o.email),
    phone: asStr(o.phone),
    headline: asStr(o.headline),
    location: asStr(o.location),
    summary: asStr(o.summary),
    skills: asStrArr(o.skills),
    experience:
      experience.length > 0
        ? experience
        : [{ company: '', role: '', start: '', end: '', summary: '' }],
    education:
      education.length > 0
        ? education
        : [{ school: '', degree: '', field: '', start: '', end: '' }],
    links: {
      linkedin: asStr(links.linkedin),
      github: asStr(links.github),
    },
  }
}
