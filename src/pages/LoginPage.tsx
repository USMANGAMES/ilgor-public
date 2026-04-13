import { motion } from 'framer-motion'
import { ArrowUpRight, Loader2, MessageCircleMore, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextField } from '@/components/ui/TextField'
import { useAppLocale } from '@/context/AppLocale'
import { loginJobbotApi } from '@/lib/api'

export function LoginPage() {
  const nav = useNavigate()
  const { t, lang, setLang } = useAppLocale()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [botLink, setBotLink] = useState('https://t.me/mafiacardlsbot')

  function sanitizeTelegramUrl(input: string): string {
    const fromUrl = input.match(
      /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/@?([A-Za-z0-9_]{4,32})/i,
    )
    const handle = fromUrl?.[1] || 'mafiacardlsbot'
    return `https://t.me/${handle}`
  }

  useEffect(() => {
    let cancelled = false
    void window.jobbot.getTelegramBotLink().then((url) => {
      if (!cancelled && url?.trim()) setBotLink(sanitizeTelegramUrl(url))
    })
    void window.jobbot.getAuthToken().then((token) => {
      if (!cancelled && token?.trim()) {
        nav('/', { replace: true })
      }
    })
    return () => {
      cancelled = true
    }
  }, [nav])

  async function openTelegram() {
    const fresh = await window.jobbot.getTelegramBotLink()
    await window.jobbot.openExternal(sanitizeTelegramUrl(fresh || botLink))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    try {
      const result = await loginJobbotApi(login.trim(), password)
      await window.jobbot.setAuth({ token: result.token, login: result.user.login })
      nav('/', { replace: true })
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Kirish muvaffaqiyatsiz bo'ldi")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-jb-bg px-4 py-6 text-slate-900">
      <div className="pointer-events-none fixed inset-0 bg-grid-fade" />
      <div className="jb-blue-orb fixed left-[-100px] top-[-60px] h-[280px] w-[280px] bg-blue-300/80" />
      <div className="jb-blue-orb fixed right-[-80px] top-[140px] h-[320px] w-[320px] bg-sky-300/55" />
      <div className="jb-blue-orb fixed bottom-[-140px] left-[30%] h-[300px] w-[300px] bg-blue-200/80" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 mx-auto flex min-h-[calc(100vh-3rem)] max-w-6xl items-center"
      >
        <div className="grid w-full gap-6 lg:grid-cols-[1fr_0.88fr]">
          <Card className="!p-8 lg:!p-10" glow>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
                <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
                <span className="h-3 w-3 rounded-full bg-[#28c840]" />
              </div>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as typeof lang)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 outline-none"
              >
                <option value="uz">UZ</option>
                <option value="ru">RU</option>
                <option value="en">EN</option>
              </select>
            </div>

            <div className="mt-8 flex max-w-2xl items-start gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] bg-gradient-to-br from-blue-600 via-blue-500 to-sky-400 shadow-glow">
                <Sparkles className="h-8 w-8 text-white" strokeWidth={2.2} />
              </div>
              <div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900 lg:text-5xl">
                  {t.login.title}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-8 text-slate-600">
                  {t.login.subtitle}
                </p>
              </div>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <div className="rounded-[24px] border border-white/80 bg-white/65 p-5">
                <MessageCircleMore className="h-5 w-5 text-blue-600" />
                <p className="mt-4 text-sm font-semibold text-slate-900">
                  {t.login.telegramTitle}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {t.login.telegramBody}
                </p>
              </div>
              <div className="rounded-[24px] border border-white/80 bg-white/65 p-5">
                <Sparkles className="h-5 w-5 text-blue-600" />
                <p className="mt-4 text-sm font-semibold text-slate-900">
                  {t.login.loginTitle}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {t.login.loginBody}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button className="!px-6 !py-3" onClick={() => void openTelegram()}>
                <MessageCircleMore className="h-4 w-4" />
                {t.login.cta}
                <ArrowUpRight className="h-4 w-4" />
              </Button>
              <p className="text-sm text-slate-500">{botLink}</p>
            </div>
          </Card>

          <Card className="!p-7 lg:!p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
              {t.login.loginTitle}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {t.login.loginBody}
            </p>

            <form onSubmit={(e) => void submit(e)} className="mt-8 space-y-4">
              <TextField
                label="Login"
                id="jb-login"
                autoComplete="username"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="jh_..."
                hint="Telegram bot yaratgan login"
              />
              <TextField
                label="Parol"
                id="jb-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                hint="Sizga berilgan parolni kiriting"
              />
              {err && (
                <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {err}
                </p>
              )}
              <Button
                type="submit"
                disabled={busy || !login.trim() || !password}
                className="w-full !py-3"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Tekshirilmoqda...
                  </>
                ) : (
                  'Kirish'
                )}
              </Button>
            </form>

            <button
              type="button"
              onClick={() => void openTelegram()}
              className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-900"
            >
              {t.login.openTelegram}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </Card>
        </div>
      </motion.div>
    </div>
  )
}
