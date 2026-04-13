import { motion } from 'framer-motion'
import { FileText, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { generateCvDraftApi, postApplicationApi } from '@/lib/api'

export function ApplyPage() {
  const [job, setJob] = useState('')
  const [lang, setLang] = useState('UZ')
  const [out, setOut] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [profileJson, setProfileJson] = useState('')
  const [journalMsg, setJournalMsg] = useState<string | null>(null)
  const [journalBusy, setJournalBusy] = useState(false)

  useEffect(() => {
    let c = false
    ;(async () => {
      try {
        const raw = await window.jobbot.getProfile()
        if (!c) setProfileJson(raw || '{}')
      } catch {
        if (!c) setProfileJson('{}')
      }
    })()
    return () => {
      c = true
    }
  }, [])

  async function run() {
    setErr(null)
    setOut('')
    setBusy(true)
    try {
      const md = await generateCvDraftApi({
        jobDescription: job,
        language: lang,
        profileJson: profileJson || (await window.jobbot.getProfile()),
      })
      setOut(md)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Xato')
    } finally {
      setBusy(false)
    }
  }

  async function recordJournal() {
    setJournalMsg(null)
    const title =
      job
        .split('\n')
        .map((l) => l.trim())
        .find(Boolean)
        ?.slice(0, 200) || 'CV generatsiyasi'
    setJournalBusy(true)
    try {
      await postApplicationApi({
        jobTitle: title,
        company: '—',
        site: 'Topshirish (CV)',
        status: 'submitted',
      })
      setJournalMsg('Topshirish jurnalga yozildi.')
    } catch (e) {
      setJournalMsg(e instanceof Error ? e.message : 'Jurnalga yozib bo‘lmadi')
    } finally {
      setJournalBusy(false)
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="CV generatsiyasi"
        description="Saqlangan profilingizdan foydalanadi. Vakansiya matnini kiriting — AI mos CV matnini tayyorlaydi."
        action={<Badge tone="accent">Markdown chiqish</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2 !p-5">
          <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <FileText className="h-4 w-4 text-blue-600" />
            Parametrlar
          </div>
          <label className="mt-4 block text-xs font-medium uppercase tracking-wider text-slate-500">
            Til
          </label>
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-white/80 bg-white/75 px-3 py-2.5 text-sm text-slate-800 outline-none ring-blue-500/20 focus:ring-4"
          >
            <option value="UZ">O‘zbek</option>
            <option value="EN">English</option>
            <option value="RU">Русский</option>
          </select>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            Profilni{' '}
            <Link to="/profile" className="text-blue-600 hover:underline">
              Profil
            </Link>{' '}
            bo‘limida yangilang — generatsiya shu JSON dan foydalanadi.
          </p>
        </Card>

        <Card className="lg:col-span-3 !p-5">
          <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Vakansiya tavsifi
          </label>
          <textarea
            value={job}
            onChange={(e) => setJob(e.target.value)}
            placeholder="Lavozim, talablar, kompaniya haqida matn…"
            className="mt-2 min-h-[220px] w-full resize-y rounded-2xl border border-white/80 bg-white/75 p-4 text-sm leading-relaxed text-slate-800 outline-none ring-blue-500/20 placeholder:text-slate-400 focus:ring-4"
          />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              disabled={busy || !job.trim()}
              onClick={() => void run()}
              className="!px-6"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generatsiya…
                </>
              ) : (
                'CV yaratish'
              )}
            </Button>
          </div>
        </Card>
      </div>

      {err && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {err}
        </motion.div>
      )}

      {out && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-800">
                Natija (Markdown)
              </h2>
              <Button
                type="button"
                variant="secondary"
                disabled={journalBusy}
                onClick={() => void recordJournal()}
                className="!text-xs"
              >
                {journalBusy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Yozilmoqda…
                  </>
                ) : (
                  'Jurnalga yozish'
                )}
              </Button>
            </div>
            {journalMsg && (
              <p className="mt-3 text-xs text-slate-500">{journalMsg}</p>
            )}
            <pre className="mt-4 max-h-[min(520px,60vh)] overflow-auto whitespace-pre-wrap rounded-2xl border border-white/80 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
              {out}
            </pre>
          </Card>
        </motion.div>
      )}
    </div>
  )
}
