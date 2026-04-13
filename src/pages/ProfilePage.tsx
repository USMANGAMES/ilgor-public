import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { ProfileEditor } from '@/components/profile/ProfileEditor'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppLocale } from '@/context/AppLocale'
import {
  emptyProfile,
  profileFromStoredJson,
  type UserProfile,
} from '@/types/profile'

export function ProfilePage() {
  const { t } = useAppLocale()
  const [initial, setInitial] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const raw = await window.jobbot.getProfile()
        const p = profileFromStoredJson(raw || '{}')
        const empty =
          !p.fullName &&
          !p.summary &&
          p.skills.length === 0 &&
          p.experience.every((e) => !e.company && !e.role)
        if (!cancelled) setInitial(empty ? emptyProfile() : p)
      } catch {
        if (!cancelled) setInitial(emptyProfile())
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (loading || !initial) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-slate-500">
        {t.profile.loading}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader title={t.profile.pageTitle} description={t.profile.pageDesc} />
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <ProfileEditor initial={initial} />
      </motion.div>
    </div>
  )
}
