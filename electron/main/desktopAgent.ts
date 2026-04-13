import type { WebContents } from 'electron'
import { getApiBaseMain } from './apiBase'
import {
  captureDesktopScreenshot,
  desktopClickNormalized,
  desktopPressKey,
  desktopScroll,
  desktopSendHotkey,
  desktopTypeText,
} from './desktopControl'

type DesktopAgentAction =
  | 'click'
  | 'doubleClick'
  | 'type'
  | 'press'
  | 'hotkey'
  | 'scroll'
  | 'wait'
  | 'done'

export type DesktopVisionPlan = {
  action: DesktopAgentAction
  nx: number | null
  ny: number | null
  text: string | null
  key:
    | 'Enter'
    | 'Tab'
    | 'Escape'
    | 'Backspace'
    | 'ArrowUp'
    | 'ArrowDown'
    | 'ArrowLeft'
    | 'ArrowRight'
    | null
  hotkey:
    | 'Ctrl+L'
    | 'Ctrl+A'
    | 'Ctrl+C'
    | 'Ctrl+V'
    | 'Ctrl+T'
    | 'Alt+Tab'
    | null
  scrollAmount: number | null
  waitMs: number | null
  done: boolean
  confidence: number
  rationale?: string
}

type DesktopAgentState = {
  running: boolean
  goal: string
  stepIndex: number
  maxSteps: number
  lastMessage: string
  stopRequested: boolean
}

const CHANNEL = 'jobbot:desktop-agent-progress'

let state: DesktopAgentState = {
  running: false,
  goal: '',
  stepIndex: 0,
  maxSteps: 0,
  lastMessage: '',
  stopRequested: false,
}

function publish(contents: WebContents, payload: Record<string, unknown>) {
  if (contents.isDestroyed()) return
  contents.send(CHANNEL, payload)
}

function describePlan(plan: DesktopVisionPlan): string {
  switch (plan.action) {
    case 'click':
      return 'Bir marta bosish'
    case 'doubleClick':
      return 'Ikki marta bosish'
    case 'type':
      return `Matn yozish: ${(plan.text || '').slice(0, 80)}`
    case 'press':
      return `Tugma bosish: ${plan.key || '-'}`
    case 'hotkey':
      return `Shortcut: ${plan.hotkey || '-'}`
    case 'scroll':
      return `Scroll: ${plan.scrollAmount ?? 0}`
    case 'wait':
      return `Kutish: ${plan.waitMs ?? 0}ms`
    case 'done':
      return 'Vazifa tugadi'
    default:
      return plan.action
  }
}

async function fetchDesktopVisionPlan(input: {
  imageBase64: string
  goal: string
  history: string[]
  stepIndex: number
  maxSteps: number
}): Promise<DesktopVisionPlan | null> {
  const api = getApiBaseMain()
  const response = await fetch(`${api}/api/ai/desktop-vision-plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) return null
  return (await response.json()) as DesktopVisionPlan
}

async function executePlan(plan: DesktopVisionPlan): Promise<void> {
  switch (plan.action) {
    case 'click':
      if (plan.nx == null || plan.ny == null) {
        throw new Error('Click uchun koordinata yo‘q')
      }
      await desktopClickNormalized(plan.nx, plan.ny, false)
      return
    case 'doubleClick':
      if (plan.nx == null || plan.ny == null) {
        throw new Error('Double click uchun koordinata yo‘q')
      }
      await desktopClickNormalized(plan.nx, plan.ny, true)
      return
    case 'type':
      await desktopTypeText((plan.text || '').slice(0, 600))
      return
    case 'press':
      if (!plan.key) throw new Error('Key press uchun tugma yo‘q')
      await desktopPressKey(plan.key)
      return
    case 'hotkey':
      if (!plan.hotkey) throw new Error('Hotkey yo‘q')
      await desktopSendHotkey(plan.hotkey)
      return
    case 'scroll':
      await desktopScroll(plan.scrollAmount ?? 0)
      return
    case 'wait':
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(150, Math.min(10_000, plan.waitMs ?? 900))),
      )
      return
    case 'done':
      return
  }
}

export function getDesktopAgentState(): DesktopAgentState {
  return { ...state }
}

export function requestDesktopAgentStop(): void {
  state = {
    ...state,
    stopRequested: true,
    lastMessage: 'To‘xtatish so‘rovi yuborildi.',
  }
}

export async function startDesktopAgent(
  goal: string,
  maxSteps: number,
  contents: WebContents,
): Promise<{ ok: boolean; error?: string }> {
  if (state.running) {
    return { ok: false, error: 'Desktop agent allaqachon ishlayapti.' }
  }

  state = {
    running: true,
    goal,
    maxSteps,
    stepIndex: 0,
    lastMessage: 'Desktop agent ishga tushdi.',
    stopRequested: false,
  }

  void (async () => {
    const history: string[] = []
    try {
      publish(contents, {
        type: 'status',
        running: true,
        message: 'Desktop agent ishga tushdi.',
        goal,
        stepIndex: 0,
        maxSteps,
      })

      for (let step = 0; step < maxSteps; step++) {
        if (state.stopRequested) {
          publish(contents, {
            type: 'stopped',
            running: false,
            message: 'Desktop agent foydalanuvchi tomonidan to‘xtatildi.',
          })
          return
        }

        state = {
          ...state,
          stepIndex: step + 1,
          lastMessage: 'Ekran tahlil qilinmoqda...',
        }

        const screenshot = await captureDesktopScreenshot()
        publish(contents, {
          type: 'screen',
          running: true,
          stepIndex: step + 1,
          maxSteps,
          screenshotBase64: screenshot.imageBase64,
          bounds: {
            width: screenshot.width,
            height: screenshot.height,
            left: screenshot.left,
            top: screenshot.top,
          },
        })

        const plan = await fetchDesktopVisionPlan({
          imageBase64: screenshot.imageBase64,
          goal,
          history: history.slice(-8),
          stepIndex: step,
          maxSteps,
        })

        if (!plan) {
          throw new Error('AI ekrandan keyingi actionni aniqlay olmadi.')
        }

        publish(contents, {
          type: 'plan',
          running: true,
          stepIndex: step + 1,
          maxSteps,
          plan,
          message: describePlan(plan),
        })

        if (plan.done || plan.action === 'done') {
          publish(contents, {
            type: 'done',
            running: false,
            message: 'Desktop agent vazifani tugatdi.',
            stepIndex: step + 1,
            maxSteps,
          })
          return
        }

        await executePlan(plan)
        history.push(
          `#${step + 1}: ${describePlan(plan)}${plan.rationale ? ` | ${plan.rationale}` : ''}`,
        )

        publish(contents, {
          type: 'action',
          running: true,
          stepIndex: step + 1,
          maxSteps,
          message: describePlan(plan),
          plan,
          history: history.slice(-8),
        })

        await new Promise((resolve) => setTimeout(resolve, 700))
      }

      publish(contents, {
        type: 'done',
        running: false,
        message: 'Desktop agent maksimal qadam limitiga yetdi.',
        stepIndex: maxSteps,
        maxSteps,
      })
    } catch (e) {
      publish(contents, {
        type: 'error',
        running: false,
        message: e instanceof Error ? e.message : 'Desktop agent xatoga uchradi.',
      })
    } finally {
      state = {
        running: false,
        goal: '',
        stepIndex: 0,
        maxSteps: 0,
        lastMessage: '',
        stopRequested: false,
      }
    }
  })()

  return { ok: true }
}
