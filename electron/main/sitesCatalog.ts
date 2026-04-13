export interface SiteCatalogEntry {
  id: string
  name: string
  region: string
  url: string
  /** oddiy foydalanuvchi uchun qisqa izoh */
  blurb: string
  /** avtomatlashtirish darajasi */
  automation: 'full' | 'partial' | 'planned'
}

export const SITES_CATALOG: SiteCatalogEntry[] = [
  {
    id: 'hh',
    name: 'HeadHunter',
    region: 'Rossiya va MDH',
    url: 'https://hh.ru',
    blurb:
      'Ish qidiruvchilar uchun asosiy platforma. Ro‘yxatdan o‘tishda email, parol va keyinchalik kod/Captcha bo‘lishi mumkin.',
    automation: 'partial',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    region: 'Global',
    url: 'https://linkedin.com',
    blurb: 'Professional tarmoq. Kuchli bot himoyasi — ulanish keyingi bosqichda.',
    automation: 'planned',
  },
  {
    id: 'indeed',
    name: 'Indeed',
    region: 'Global',
    url: 'https://indeed.com',
    blurb: 'Global vakansiyalar. Integratsiya rejalashtirilgan.',
    automation: 'planned',
  },
  {
    id: 'glassdoor',
    name: 'Glassdoor',
    region: 'Global',
    url: 'https://glassdoor.com',
    blurb: 'Sharhlar va vakansiyalar. Integratsiya rejalashtirilgan.',
    automation: 'planned',
  },
  {
    id: 'zarplata',
    name: 'Zarplata.ru',
    region: 'MDH',
    url: 'https://zarplata.ru',
    blurb: 'hh.ru guruhi. Keyingi bosqich.',
    automation: 'planned',
  },
]
