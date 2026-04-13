import { motion } from 'framer-motion'
import { ArrowRight, Cloud, Shield, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppLocale } from '@/context/AppLocale'
import { fetchAiStatus, fetchHealth } from '@/lib/api'

export function HomePage() {
  const { t } = useAppLocale()
  const [backendOk, setBackendOk] = useState<boolean | null>(null)
  const [aiReady, setAiReady] = useState<boolean | null>(null)
  const [aiModel, setAiModel] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const ok = await fetchHealth()
      if (!cancelled) setBackendOk(ok)
      if (ok) {
        try {
          const status = await fetchAiStatus()
          if (!cancelled) {
            setAiReady(status.configured)
            setAiModel([status.provider, status.model].filter(Boolean).join(' • '))
          }
        } catch {
          if (!cancelled) setAiReady(false)
        }
      } else if (!cancelled) {
        setAiReady(null)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const cards: Array<{
    icon: typeof Cloud
    title: string
    body: string
    badge: 'success' | 'warn' | 'neutral' | 'accent'
    badgeText: string
  }> = [
    {
      icon: Cloud,
      title: 'Backend',
      body:
        backendOk === false
          ? "Backendga ulanib bo'lmadi. Lokal servis yoki server manzilini tekshiring."
          : backendOk === true
            ? "Backend alohida ishlayapti. Desktop ilova, Telegram bot va admin panel shu servis bilan ishlaydi."
            : 'Tekshirilmoqda...',
      badge: backendOk ? 'success' : backendOk === false ? 'warn' : 'neutral',
      badgeText:
        backendOk === true ? 'Ulangan' : backendOk === false ? 'Muammo' : 'Kutilmoqda',
    },
    {
      icon: Sparkles,
      title: 'AI',
      body:
        aiReady === true
          ? `Resume, cover letter va vizual agent tayyor.${aiModel ? ` ${aiModel}` : ''}`
          : aiReady === false
            ? "AI hali tayyor emas. Server kalitlari yoki model sozlamasini tekshirish kerak."
            : 'Tekshirilmoqda...',
      badge: aiReady ? 'accent' : aiReady === false ? 'warn' : 'neutral',
      badgeText: aiReady ? 'Faol' : aiReady === false ? "O'chiq" : 'Kutilmoqda',
    },
    {
      icon: Shield,
      title: 'Desktop',
      body:
        "Installer tayyorlangan. Ilova .exe ko'rinishida o'rnatiladi va backendni alohida serverga ulash mumkin.",
      badge: 'neutral' as const,
      badgeText: '.exe',
    },
  ]

  return (
    <div className="space-y-10">
      <PageHeader
        title={t.home.title}
        description={t.home.description}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/sites">
              <Button className="!px-5">
                {t.home.openSites} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/agent">
              <Button variant="secondary" className="!px-5">
                {t.home.openAgent}
              </Button>
            </Link>
            <Link to="/profile">
              <Button variant="secondary" className="!px-5">
                {t.home.openProfile}
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        {cards.map((item, i) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i, duration: 0.35 }}
          >
            <Card className="h-full !p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50">
                  <item.icon className="h-5 w-5 text-blue-600" />
                </div>
                <Badge tone={item.badge}>{item.badgeText}</Badge>
              </div>
              <h3 className="mt-4 text-sm font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">Ish jarayoni</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            "1. Profilni to'ldiring yoki matndan avtomatik yig'ing.",
            "2. hh.ru ga kiring, rezyumeni AI bilan to'ldiring va tekshirtiring.",
            "3. Tanlangan vakansiyalarga tilga mos cover letter bilan topshiring.",
          ].map((text, idx) => (
            <div
              key={text}
              className="rounded-[24px] border border-white/80 bg-white/70 p-4"
            >
              <span className="text-xs font-bold text-blue-600/80">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
