import { Bot, Loader2, MonitorSmartphone, Square, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'

type ProgressEvent = {
  type: string
  running?: boolean
  message?: string
  stepIndex?: number
  maxSteps?: number
  screenshotBase64?: string
  plan?: {
    action?: string
    rationale?: string
    confidence?: number
    text?: string | null
    key?: string | null
    hotkey?: string | null
    scrollAmount?: number | null
  }
  history?: string[]
}

export function DesktopAgentPage() {
  const [goal, setGoal] = useState(
    "Brauzerni ochib openai.com ga boring va bosh sahifani ko'rsating.",
  )
  const [maxSteps, setMaxSteps] = useState(12)
  const [running, setRunning] = useState(false)
  const [status, setStatus] = useState('Desktop agent tayyor.')
  const [events, setEvents] = useState<ProgressEvent[]>([])
  const [lastShot, setLastShot] = useState<string | null>(null)

  useEffect(() => {
    const handler = (_event: unknown, payload: ProgressEvent) => {
      setEvents((current) => [payload, ...current].slice(0, 24))
      if (payload.screenshotBase64) {
        setLastShot(payload.screenshotBase64)
      }
      if (typeof payload.running === 'boolean') {
        setRunning(payload.running)
      }
      if (payload.message) {
        setStatus(payload.message)
      }
    }

    void window.jobbot.desktopAgentStatus().then((state) => {
      setRunning(state.running)
      setStatus(state.lastMessage || 'Desktop agent tayyor.')
    })

    window.ipcRenderer.on('jobbot:desktop-agent-progress', handler)
    return () => {
      window.ipcRenderer.off('jobbot:desktop-agent-progress', handler)
    }
  }, [])

  async function start() {
    setEvents([])
    setLastShot(null)
    const result = await window.jobbot.desktopAgentStart({
      goal: goal.trim(),
      maxSteps,
    })
    if (!result.ok) {
      setStatus(result.error || 'Desktop agent ishga tushmadi.')
      setRunning(false)
      return
    }
    setRunning(true)
    setStatus('Desktop agent ishga tushdi.')
  }

  async function stop() {
    await window.jobbot.desktopAgentStop()
    setStatus("To'xtatish so'rovi yuborildi.")
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Desktop Agent"
        description="Bu rejim hh.ru script emas. AI ekranni to'liq ko'rib, keyingi actionni rejalaydi va kompyuterga click, scroll, type hamda shortcut yuboradi."
        action={
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                running
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-white/80 text-slate-500'
              }`}
            >
              {running ? 'Ishlayapti' : 'Tayyor'}
            </span>
          </div>
        }
      />

      <Card className="!p-5">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Vazifa
              </label>
              <textarea
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="mt-2 min-h-[160px] w-full resize-y rounded-2xl border border-white/80 bg-white/75 p-4 text-sm leading-relaxed text-slate-800 outline-none ring-blue-500/20 focus:ring-4"
                placeholder="Masalan: Brauzerni och, hh.ru ga kir, qidiruv maydonini top..."
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs text-slate-400">
                Max qadam:
                <input
                  type="number"
                  min={3}
                  max={40}
                  value={maxSteps}
                  onChange={(e) =>
                    setMaxSteps(
                      Math.max(3, Math.min(40, Number(e.target.value) || 12)),
                    )
                  }
                  className="ml-2 w-20 rounded-xl border border-white/80 bg-white/75 px-2 py-1 text-sm text-slate-800"
                />
              </label>
              <Button
                disabled={running || !goal.trim()}
                onClick={() => void start()}
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Ishlayapti...
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4" />
                    Agentni boshlash
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                disabled={!running}
                onClick={() => void stop()}
              >
                <Square className="h-4 w-4" />
                To'xtatish
              </Button>
            </div>

            <div className="rounded-2xl border border-white/80 bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Holat
              </p>
              <p className="mt-2 text-sm text-slate-700">{status}</p>
              <p className="mt-2 text-xs text-slate-500">
                Eslatma: agent butun ekran bilan ishlaydi. Sichqoncha va fokusni
                boshqa joyga olib ketmang, aks holda planning chalg'iydi.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-white/80 bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <MonitorSmartphone className="h-4 w-4 text-blue-600" />
                So'nggi ekran
              </div>
              {lastShot ? (
                <img
                  src={`data:image/png;base64,${lastShot}`}
                  alt="Desktop preview"
                  className="mt-4 max-h-[360px] w-full rounded-2xl border border-white/80 object-contain"
                />
              ) : (
                <div className="mt-4 flex h-[260px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/80 text-sm text-slate-500">
                  Screenshot hali yo'q
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      <Card className="!p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Bot className="h-4 w-4 text-blue-600" />
          Agent jurnali
        </div>
        <div className="mt-4 space-y-3">
          {events.length === 0 && (
            <p className="text-sm text-slate-500">Agent hali ishga tushmagan.</p>
          )}
          {events.map((event, index) => (
            <div
              key={`${event.type}-${index}`}
              className="rounded-2xl border border-white/80 bg-white/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">
                  {event.message || event.type}
                </p>
                {(event.stepIndex || event.maxSteps) && (
                  <span className="text-xs text-slate-500">
                    {event.stepIndex || 0}/{event.maxSteps || 0}
                  </span>
                )}
              </div>
              {event.plan && (
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Action: {event.plan.action || '-'}
                  {event.plan.rationale ? ` | ${event.plan.rationale}` : ''}
                  {typeof event.plan.confidence === 'number'
                    ? ` | conf ${event.plan.confidence.toFixed(2)}`
                    : ''}
                </p>
              )}
              {event.history && event.history.length > 0 && (
                <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-slate-950 p-3 text-xs text-slate-100">
                  {event.history.join('\n')}
                </pre>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
