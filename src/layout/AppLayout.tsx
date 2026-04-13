import { AnimatePresence, motion } from 'framer-motion'
import {
  Bot,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  Send,
  Settings2,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAgentLock } from '@/context/AgentLockContext'
import { useAppLocale, type AppLang } from '@/context/AppLocale'

function AnimatedOutlet() {
  const location = useLocation()
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="min-h-0"
      >
        <Outlet />
      </motion.div>
    </AnimatePresence>
  )
}

export function AppLayout() {
  const navigate = useNavigate()
  const { lang, setLang, t } = useAppLocale()
  const { mode: agentLockMode } = useAgentLock()
  const [login, setLogin] = useState<string | null>(null)

  const nav = useMemo(
    () => [
      { to: '/', label: t.nav.home, icon: Home, end: true },
      { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
      { to: '/profile', label: t.nav.profile, icon: UserRound },
      { to: '/sites', label: t.nav.sites, icon: Globe },
      { to: '/apply', label: t.nav.apply, icon: Send },
      { to: '/agent', label: t.nav.agent, icon: Bot },
      { to: '/settings', label: t.nav.settings, icon: Settings2 },
    ],
    [t],
  )

  useEffect(() => {
    let cancelled = false
    void window.jobbot.getAuthLogin().then((value) => {
      if (!cancelled) setLogin(value)
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function logout() {
    await window.jobbot.clearAuth()
    navigate('/login', { replace: true })
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-jb-bg text-slate-900 antialiased">
      <div className="pointer-events-none fixed inset-0 bg-grid-fade" />
      <div className="jb-blue-orb fixed left-[-120px] top-[-80px] h-[280px] w-[280px] bg-blue-300/80" />
      <div className="jb-blue-orb fixed right-[-90px] top-[120px] h-[320px] w-[320px] bg-sky-300/60" />
      <div className="jb-blue-orb fixed bottom-[-120px] left-[35%] h-[260px] w-[260px] bg-blue-200/70" />
      <div className="pointer-events-none fixed inset-0 jb-noise opacity-20" />

      <div className="relative z-10 flex min-h-screen gap-6 px-5 py-5 lg:px-6">
        <aside className="jb-glass relative hidden w-[290px] shrink-0 rounded-[32px] border border-white/70 p-4 shadow-card lg:flex lg:flex-col">
          <div className="mb-4 flex items-center gap-2 px-2 pt-1">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </div>

          <div className="flex items-center gap-3 rounded-[26px] border border-white/80 bg-white/60 px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-blue-500 to-sky-400 shadow-glow">
              <Sparkles className="h-5 w-5 text-white" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-slate-900">
                Job Hunter Global
              </div>
              <div className="text-xs text-slate-500">AI hiring desktop app</div>
            </div>
          </div>

          <nav className="mt-6 flex flex-1 flex-col gap-1">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'group flex items-center gap-3 rounded-2xl px-4 py-3 text-[13px] font-medium transition-all',
                    isActive
                      ? 'bg-gradient-to-r from-blue-600 to-sky-400 text-white shadow-[0_18px_38px_-28px_rgba(37,99,235,0.95)]'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      className={[
                        'h-[18px] w-[18px] shrink-0 transition-colors',
                        isActive ? 'text-white' : 'text-slate-500 group-hover:text-blue-600',
                      ].join(' ')}
                      strokeWidth={2}
                    />
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="ml-auto h-2 w-2 rounded-full bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.9)]" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="space-y-3 border-t border-slate-200/70 pt-4">
            <div className="rounded-[24px] border border-white/80 bg-white/60 px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  {t.shell.profileLabel}
                </p>
                <label className="flex items-center gap-2 text-[11px] font-medium text-slate-500">
                  {t.shell.langLabel}
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as AppLang)}
                    className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 outline-none"
                  >
                    <option value="uz">UZ</option>
                    <option value="ru">RU</option>
                    <option value="en">EN</option>
                  </select>
                </label>
              </div>
              <p className="mt-2 text-sm font-medium text-slate-900">
                {login || 'admin'}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {t.shell.profileHint}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-slate-600 transition-colors hover:bg-white/60 hover:text-rose-600"
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
              {t.nav.logout}
            </button>
          </div>
        </aside>

        <main className="min-h-0 flex-1 overflow-hidden">
          <div className="jb-glass flex h-full min-h-[calc(100vh-2.5rem)] flex-col rounded-[36px] border border-white/70 shadow-card">
            <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">{t.shell.appTitle}</p>
                <p className="mt-1 text-sm text-slate-600">{t.shell.appSubtitle}</p>
              </div>
              <div className="rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium text-blue-700">
                v0.1.0
              </div>
            </div>

            <div className="relative min-h-0 flex-1 overflow-auto px-6 py-6 lg:px-10 lg:py-8">
              {agentLockMode !== 'idle' && (
                <div
                  className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px]"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="agent-lock-title"
                >
                  <div className="mx-4 max-w-lg rounded-2xl border border-cyan-400/35 bg-gradient-to-b from-slate-900/98 to-slate-950/98 p-8 text-center shadow-[0_0_60px_-12px_rgba(34,211,238,0.45)]">
                    <div className="relative mx-auto mb-5 h-20 w-20">
                      <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/25" />
                      <span className="absolute inset-2 animate-pulse rounded-full bg-cyan-500/20" />
                      <span className="relative flex h-full w-full items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-950/50">
                        <Bot className="h-9 w-9 text-cyan-300" strokeWidth={2} />
                      </span>
                    </div>
                    <p
                      id="agent-lock-title"
                      className="text-lg font-semibold tracking-tight text-cyan-100"
                    >
                      {t.sites.agentLockTitle}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      {agentLockMode === 'apply'
                        ? t.sites.agentLockApply
                        : t.sites.agentLockResume}
                    </p>
                    <p className="mt-4 text-xs leading-relaxed text-slate-500">
                      {t.sites.agentLockFooter}
                    </p>
                  </div>
                </div>
              )}
              <div className="mx-auto max-w-6xl">
                <AnimatedOutlet />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
