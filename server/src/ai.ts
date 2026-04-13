import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions'
import {
  getChatModelName,
  getVisionModelName,
  isLlmConfigured,
  llmChatCompletion,
} from './llmChat.js'

export {
  isLlmConfigured as isAiConfigured,
  getChatModelName as getChatModel,
  getVisionModelName as getVisionModel,
} from './llmChat.js'

const AI_CFG_ERR =
  'AI sozlanmagan: Azure, OPENAI_API_KEY, ANTHROPIC_API_KEY (Claude), yoki GEMINI_API_KEY. Tanlash: AI_PROVIDER=claude|gemini|openai|auto'

export type HhVisionClickResult = {
  nx: number
  ny: number
  confidence: number
} | null

export type DesktopVisionPlan = {
  action:
    | 'click'
    | 'doubleClick'
    | 'type'
    | 'press'
    | 'hotkey'
    | 'scroll'
    | 'wait'
    | 'done'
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

/**
 * HeadHunter / ish sayti skrinshoti bo‘yicha bitta tugma/havola markaziga bosish nuqtasi.
 */
export async function hhVisionClickPoint(input: {
  imageBase64: string
  instruction: string
}): Promise<HhVisionClickResult> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getVisionModelName()
  const system = `You help browser automation on job sites (HeadHunter hh.ru, English hh, etc.). The user sends a screenshot and a goal.

Rules:
- UI may be in Russian, English, Uzbek, Kazakh, or other languages — identify controls by appearance and text, not assumptions.
- Return ONLY valid JSON: {"nx":0.5,"ny":0.88,"confidence":0.95}
- nx and ny are normalized coordinates (0 to 1) of the CENTER of the ONE clickable target: (0,0) top-left of image, (1,1) bottom-right.
- Choose the exact control described in the goal (button or link center). Do not click warnings or decorative areas.
- If the target is missing or ambiguous, return {"nx":null,"ny":null,"confidence":0}`

  const user = `Goal:\n${input.instruction}\n\nAnalyze the screenshot and return JSON only.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: [
        { type: 'text', text: user },
        {
          type: 'image_url',
          image_url: {
            url: `data:image/png;base64,${input.imageBase64}`,
            detail: 'high',
          },
        },
      ],
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.1,
    max_tokens: 350,
    response_format: { type: 'json_object' },
  })

  if (!text) return null
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  try {
    const o = JSON.parse(cleaned) as {
      nx?: unknown
      ny?: unknown
      confidence?: unknown
    }
    if (o.nx == null || o.ny == null) return null
    const nx = Number(o.nx)
    const ny = Number(o.ny)
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null
    const confidence =
      typeof o.confidence === 'number' && Number.isFinite(o.confidence)
        ? o.confidence
        : 0.8
    return { nx, ny, confidence }
  } catch {
    return null
  }
}

export async function desktopVisionPlanner(input: {
  imageBase64: string
  goal: string
  history: string[]
  stepIndex: number
  maxSteps: number
}): Promise<DesktopVisionPlan | null> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getVisionModelName()
  const historyText = input.history.slice(-8).join('\n') || '(no previous actions)'
  const system = `You are a Windows desktop computer-use planner. The screenshot is the CURRENT full desktop. Your task is to advance the user's goal safely and efficiently using one UI action at a time.

Output ONLY valid JSON with these keys:
- "action": "click" | "doubleClick" | "type" | "press" | "hotkey" | "scroll" | "wait" | "done"
- "nx": number 0-1 or null
- "ny": number 0-1 or null
- "text": string or null
- "key": "Enter" | "Tab" | "Escape" | "Backspace" | "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | null
- "hotkey": "Ctrl+L" | "Ctrl+A" | "Ctrl+C" | "Ctrl+V" | "Ctrl+T" | "Alt+Tab" | null
- "scrollAmount": integer -2400..2400 or null
- "waitMs": integer 150..5000 or null
- "done": boolean
- "confidence": number 0-1
- "rationale": short English string, max 120 chars

Rules:
- Return exactly one next action only.
- Prefer click on visible targets. Use normalized screen coordinates of the target center.
- Use "type" only for short text you are highly confident about.
- Use "hotkey" only when it clearly helps, e.g. Ctrl+L for browser address bar.
- Use "scroll" when the next target is likely off-screen.
- Use "wait" if the UI is loading or transitioning.
- If the goal is completed or blocked by destructive/security-sensitive confirmation, return "done".
- Never invent hidden state. Base decisions only on the screenshot and history.
- Avoid dangerous operations like deleting files, changing passwords, payments, or confirming unknown security dialogs. In those cases prefer "done" with low confidence.`

  const user = `Goal:
${input.goal}

Step ${input.stepIndex + 1} / ${input.maxSteps}

Previous actions:
${historyText}

Analyze the screenshot and return JSON only.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: [
        { type: 'text', text: user },
        {
          type: 'image_url',
          image_url: {
            url: `data:image/png;base64,${input.imageBase64}`,
            detail: 'high',
          },
        },
      ],
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.15,
    max_tokens: 550,
    response_format: { type: 'json_object' },
  })

  if (!text) return null
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (!extracted) return null
    parsed = extracted
  }

  const actionRaw = String(parsed.action ?? 'click')
  const allowedActions = new Set([
    'click',
    'doubleClick',
    'type',
    'press',
    'hotkey',
    'scroll',
    'wait',
    'done',
  ])
  const action = allowedActions.has(actionRaw)
    ? (actionRaw as DesktopVisionPlan['action'])
    : 'click'

  const numOrNull = (value: unknown) => {
    if (value == null) return null
    const n = Number(value)
    return Number.isFinite(n) ? n : null
  }

  const keyRaw = parsed.key == null ? null : String(parsed.key)
  const allowedKeys = new Set([
    'Enter',
    'Tab',
    'Escape',
    'Backspace',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ])
  const hotkeyRaw = parsed.hotkey == null ? null : String(parsed.hotkey)
  const allowedHotkeys = new Set([
    'Ctrl+L',
    'Ctrl+A',
    'Ctrl+C',
    'Ctrl+V',
    'Ctrl+T',
    'Alt+Tab',
  ])

  return {
    action,
    nx: (() => {
      const n = numOrNull(parsed.nx)
      return n == null ? null : Math.min(1, Math.max(0, n))
    })(),
    ny: (() => {
      const n = numOrNull(parsed.ny)
      return n == null ? null : Math.min(1, Math.max(0, n))
    })(),
    text:
      typeof parsed.text === 'string' ? parsed.text.slice(0, 600) : null,
    key:
      keyRaw && allowedKeys.has(keyRaw)
        ? (keyRaw as DesktopVisionPlan['key'])
        : null,
    hotkey:
      hotkeyRaw && allowedHotkeys.has(hotkeyRaw)
        ? (hotkeyRaw as DesktopVisionPlan['hotkey'])
        : null,
    scrollAmount: (() => {
      const n = numOrNull(parsed.scrollAmount)
      return n == null ? null : Math.max(-2400, Math.min(2400, Math.round(n)))
    })(),
    waitMs: (() => {
      const n = numOrNull(parsed.waitMs)
      return n == null ? null : Math.max(150, Math.min(5000, Math.round(n)))
    })(),
    done: parsed.done === true,
    confidence:
      typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
        ? Math.min(1, Math.max(0, parsed.confidence))
        : 0.7,
    rationale:
      typeof parsed.rationale === 'string'
        ? parsed.rationale.slice(0, 120)
        : undefined,
  }
}

export type HhResumeVisionPlanField = 'resumeTitle' | 'about' | 'skills'

export type HhResumeVisionPlan = {
  action: 'click' | 'press' | 'scroll' | 'done'
  nx: number | null
  ny: number | null
  key: 'Enter' | 'Tab' | 'Escape' | 'Backspace' | null
  scrollDown: number | null
  /** Click keyingi qadamda klient shu maydon uchun to‘liq matnni yozadi */
  afterClickTypeField: HhResumeVisionPlanField | null
  done: boolean
  confidence: number
  rationale?: string
}

/**
 * hh.ru rezyume tahriri: skrinshot + kontekst bo‘yicha keyingi bitta UI harakati.
 * Matnlar planner orqali emas — Electron tomonida autofill paketidan yoziladi.
 */
export async function hhResumeVisionPlanner(input: {
  imageBase64: string
  pageUrl: string
  stepIndex: number
  maxSteps: number
  filledFields: HhResumeVisionPlanField[]
  resumeTitlePreview: string
  aboutPreview: string
  skillsPreview: string
}): Promise<HhResumeVisionPlan | null> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getVisionModelName()
  const filled = input.filledFields.join(', ') || '(none yet)'
  const system = `You are a visual automation planner for HeadHunter (hh.ru) resume editing. The screenshot is the current browser viewport (Russian UI, Magritte design system).

Your job: guide step-by-step to a professional published resume state:
1) Open resume edit if on list page (e.g. «Редактировать», «Дополнить резюме», pencil/edit on first resume card).
2) Fill empty fields: resume title (often «Название» / headline), long «О себе» / about (often a contenteditable div), key skills (tags or comma input).
3) When those are filled, click the primary «Сохранить» / Save for the resume form.

Output ONLY valid JSON with these keys:
- "action": "click" | "press" | "scroll" | "done"
- "nx": number 0-1 or null — normalized X of click center (0=left, 1=right)
- "ny": number 0-1 or null — normalized Y of click center (0=top, 1=bottom)
- "key": "Enter" | "Tab" | "Escape" | "Backspace" | null — for action "press"
- "scrollDown": integer 200-900 or null — positive pixels to scroll down (mouse wheel) when action is "scroll"
- "afterClickTypeField": "resumeTitle" | "about" | "skills" | null — ONLY when action is "click": if you click inside the EMPTY input/textarea/contenteditable div for that field so the client can type the FULL text.
- "done": boolean — true only if the resume is saved or the screen clearly shows success.
- "confidence": number 0-1
- "rationale": string optional, max 120 chars, English

Rules:
- Prefer one clear target per step.
- If a cookie banner or modal blocks, click accept/close or press Escape.
- If the needed control is below the fold, use action "scroll" instead of guessing coordinates.
- If filledFields already lists a field, skip refilling unless the screenshot shows that field is clearly empty.
- For "about", click inside the large multiline area (often a contenteditable div); for skills, click the skills input/chips area.
- Never invent employer names; the client inserts pre-written Russian text from the server.`

  const user = `Step ${input.stepIndex + 1} / ${input.maxSteps}
Current URL: ${input.pageUrl || '(unknown)'}
(Typical resume list: https://hh.ru/applicant/my_resumes )

Already reported as filled by automation: ${filled}

Autofill pack previews (client will type FULL text when you set afterClickTypeField — do not output full text yourself):
- resumeTitle: ${input.resumeTitlePreview.slice(0, 200)}
- about (start): ${input.aboutPreview.slice(0, 280)}
- skills: ${input.skillsPreview.slice(0, 400)}

Analyze the screenshot and return the next single action as JSON only.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: [
        { type: 'text', text: user },
        {
          type: 'image_url',
          image_url: {
            url: `data:image/png;base64,${input.imageBase64}`,
            detail: 'high',
          },
        },
      ],
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.15,
    max_tokens: 500,
    response_format: { type: 'json_object' },
  })

  if (!text) return null
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  let o: Record<string, unknown>
  try {
    o = JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (!extracted) return null
    o = extracted
  }

  const actionRaw = String(o.action ?? 'click').toLowerCase()
  const action: HhResumeVisionPlan['action'] =
    actionRaw === 'press'
      ? 'press'
      : actionRaw === 'scroll'
        ? 'scroll'
        : actionRaw === 'done'
          ? 'done'
          : 'click'

  const nx = o.nx == null ? null : Number(o.nx)
  const ny = o.ny == null ? null : Number(o.ny)
  const scrollDown = o.scrollDown == null ? null : Number(o.scrollDown)
  const keyRaw = o.key == null ? null : String(o.key)
  const key: HhResumeVisionPlan['key'] =
    keyRaw === 'Enter' ||
    keyRaw === 'Tab' ||
    keyRaw === 'Escape' ||
    keyRaw === 'Backspace'
      ? keyRaw
      : null

  let afterClickTypeField: HhResumeVisionPlanField | null = null
  const f = o.afterClickTypeField
  if (f === 'resumeTitle' || f === 'about' || f === 'skills') {
    afterClickTypeField = f
  }

  const confidence =
    typeof o.confidence === 'number' && Number.isFinite(o.confidence)
      ? Math.min(1, Math.max(0, o.confidence))
      : 0.7
  const done = o.done === true
  const rationale =
    typeof o.rationale === 'string' ? o.rationale.slice(0, 200) : undefined

  return {
    action,
    nx:
      nx != null && Number.isFinite(nx) ? Math.min(1, Math.max(0, nx)) : null,
    ny:
      ny != null && Number.isFinite(ny) ? Math.min(1, Math.max(0, ny)) : null,
    key: action === 'press' ? key : null,
    scrollDown:
      action === 'scroll' &&
      scrollDown != null &&
      Number.isFinite(scrollDown)
        ? Math.min(1200, Math.max(120, Math.round(scrollDown)))
        : null,
    afterClickTypeField: action === 'click' ? afterClickTypeField : null,
    done,
    confidence,
    rationale,
  }
}

export async function generateCvDraft(input: {
  profileJson: string
  jobDescription: string
  language?: string
}): Promise<string> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const lang = input.language?.trim() || 'UZ'

  const system = `You are an expert resume writer. Output a tailored CV/resume in Markdown only.
Optimize for ATS (keywords from the job description). Language: ${lang}.
Use clear sections: Summary, Skills, Experience, Education. Be truthful to the profile JSON only.`

  const user = `Candidate profile (JSON):\n${input.profileJson}\n\nJob description:\n${input.jobDescription}`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.35,
  })
  if (!text) throw new Error('AI javob bermadi')
  return text
}

/**
 * Vakansiya uchun professional cover / motivation letter.
 * Til: elon matnining asosiy tili bilan bir xil (RU, EN, UZ va h.k.).
 */
export async function generateCoverLetter(input: {
  profileJson: string
  jobTitle: string
  jobSnippet: string
  jobDescription?: string
}): Promise<string> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const desc = (input.jobDescription?.trim() || input.jobSnippet || '').slice(0, 14_000)
  const system = `You are a senior career coach for HeadHunter (hh.ru) applications.

LANGUAGE (critical): Read the job title and job description. Write the ENTIRE cover letter in the same primary language as the vacancy text (e.g. if the posting is in Russian, write in Russian; if in English, English; if in Uzbek (Latin or Cyrillic), match that). If the posting is genuinely bilingual, prefer the language used for requirements and responsibilities. Do not translate the candidate's facts into a different language than the job ad.

CONTENT: 3–5 short paragraphs. Motivation must reflect the actual role and duties from the description. Use ONLY facts from the candidate profile JSON — no invented employers, degrees, or skills.

STYLE: Professional, warm, concise. Plain text only — no markdown, no subject line, no excessive «Уважаемый» formulas.`

  const user = `Candidate profile (JSON):\n${input.profileJson.slice(0, 80_000)}\n\nJob title:\n${input.jobTitle}\n\nJob description (from employer):\n${desc}`
  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.4,
  })
  if (!text) throw new Error('AI javob bermadi')
  return text
}

const PROFILE_JSON_SCHEMA_HINT = `{
  "fullName": "",
  "email": "",
  "phone": "",
  "headline": "",
  "location": "",
  "summary": "",
  "skills": ["..."],
  "experience": [{"company":"","role":"","start":"","end":"","summary":""}],
  "education": [{"school":"","degree":"","field":"","start":"","end":""}],
  "links": {"linkedin":"","github":""}
}`

/** Matndan strukturalangan profil JSON (object) */
export async function parseProfileFromText(rawText: string): Promise<Record<string, unknown>> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const system = `You extract a job candidate profile from unstructured text. Output ONLY valid JSON, no markdown.
Use this exact shape (fill from the text; use empty string or [] if unknown):
${PROFILE_JSON_SCHEMA_HINT}
Be accurate; do not invent employers or degrees not implied by the text.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    { role: 'user', content: rawText.slice(0, 120_000) },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.2,
    response_format: { type: 'json_object' },
  })

  if (!text) throw new Error('AI javob bermadi')
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  try {
    return JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (extracted) return extracted
    throw new Error('AI javobi JSON sifatida tahlil qilinmadi')
  }
}

/**
 * hh.ru / ish bozori uchun profil to‘liqligi va professional tavsiyalar (Telegram bildirishnoma uchun).
 */
export async function auditProfileForHeadHunter(profileJson: string): Promise<{
  missingForHh: string[]
  improvements: string
  telegramSummary: string
}> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const system = `You are a senior HR-tech expert for HeadHunter (hh.ru) and the Russian/CIS job market.
Analyze ONLY the JSON profile. Output ONLY valid JSON (no markdown) with exactly these keys:
- "missingForHh": string[] — 3–12 short items in Russian naming concrete gaps (e.g. empty photo, weak headline, no salary expectation, short experience bullets, missing LinkedIn, no key skills for target role).
- "improvements": string — 2–5 sentences in Uzbek (Latin script) telling the candidate how to make the profile more professional on hh.ru.
- "telegramSummary": string — max 900 characters, Uzbek (Latin), for a Telegram notification: title line "Profil tekshiruvi (hh.ru)", then bullet-style lines with missing items and top 3 actions. No JSON, no code fences inside this string.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: `Candidate profile JSON:\n${profileJson.slice(0, 100_000)}`,
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.25,
    response_format: { type: 'json_object' },
  })

  if (!text) throw new Error('AI javob bermadi')
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  let parsed: {
    missingForHh?: unknown
    improvements?: unknown
    telegramSummary?: unknown
  }
  try {
    parsed = JSON.parse(cleaned) as typeof parsed
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (!extracted) throw new Error('AI javobi JSON sifatida tahlil qilinmadi')
    parsed = extracted as typeof parsed
  }

  const missingRaw = parsed.missingForHh
  const missingForHh = Array.isArray(missingRaw)
    ? missingRaw.map((x) => String(x).trim()).filter(Boolean)
    : []

  const improvements =
    typeof parsed.improvements === 'string' ? parsed.improvements.trim() : ''
  const telegramSummary =
    typeof parsed.telegramSummary === 'string'
      ? parsed.telegramSummary.trim()
      : ''

  const fallbackTelegram =
    missingForHh.length > 0
      ? `Profil tekshiruvi (hh.ru)\nYetishmayapti: ${missingForHh.slice(0, 8).join('; ')}`
      : 'Profil tekshiruvi (hh.ru)\nAsosiy maydonlar to‘ldirilgan; tafsilotlarni hh.ru da yangilang.'

  return {
    missingForHh,
    improvements,
    telegramSummary: telegramSummary || fallbackTelegram,
  }
}

export type HhResumeMorningReview = {
  /** hh.ru rezyume muharririda qilinadigan qadamlar (odatda ruscha — saytda shunday ko‘rinadi) */
  hhEditorStepsRu: string[]
  /** Job Hunter Global «Profil» sahifasida nimalarni yangilash */
  syncJobBotProfileUz: string[]
  /** HH da «nomi lavozim» / resume title uchun taklif (rus.) */
  suggestedResumeTitleRu: string
  /** Foydalanuvchiga qisqa ertalab rejasi (o‘zbek lotin) */
  morningBriefingUz: string
  /** Telegram xabari (o‘zbek lotin, qisqa) */
  telegramSummary: string
}

/**
 * Topshirishdan oldin: HeadHunter saytidagi rezyume + Job Hunter Global profilini muvofiqlashtirish rejasi.
 * Eski rezyume bo‘lsa ham — nimalarni yangilash kerakligini aniq qiladi.
 */
export async function hhResumeMorningReview(
  profileJson: string,
): Promise<HhResumeMorningReview> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const system = `You are a HeadHunter (hh.ru) resume expert. The user will apply to jobs on hh.ru. Their Job Hunter Global profile JSON may differ from what is published on hh.ru — they must UPDATE the resume ON hh.ru before applying (photos, resume title, salary visibility, experience blocks, skills, portfolio links, etc.).

Output ONLY valid JSON (no markdown) with exactly these keys:
- "hhEditorStepsRu": string[] — 6–14 concrete steps the user should do IN the hh.ru resume editor (short lines in Russian, actionable: e.g. refresh headline, add photo, fix employment dates, add key skills matching target role, fill «О себе», set salary or hide, attach portfolio).
- "syncJobBotProfileUz": string[] — 4–10 bullets in Uzbek (Latin) on what to align in the desktop Job Hunter Global profile so AI cover letters and search match the improved HH resume.
- "suggestedResumeTitleRu": string — one line, professional resume title for hh.ru (Russian), derived from profile, max ~120 chars.
- "morningBriefingUz": string — 3–6 sentences in Uzbek (Latin): daily habit — open hh.ru resumes each morning, sync with Job Hunter Global, then apply.
- "telegramSummary": string — max 900 chars, Uzbek (Latin), title "HH rezyume tekshiruvi", bullets for top fixes on hh.ru + reminder to open editor.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: `Job Hunter Global / candidate profile JSON (may not match hh.ru published resume):\n${profileJson.slice(0, 100_000)}`,
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.3,
    response_format: { type: 'json_object' },
  })

  if (!text) throw new Error('AI javob bermadi')
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (!extracted) throw new Error('AI javobi JSON sifatida tahlil qilinmadi')
    parsed = extracted
  }

  const asStrArr = (k: string) => {
    const v = parsed[k]
    return Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : []
  }
  const hhEditorStepsRu = asStrArr('hhEditorStepsRu')
  const syncJobBotProfileUz = asStrArr('syncJobBotProfileUz')
  const suggestedResumeTitleRu = String(parsed.suggestedResumeTitleRu ?? '').trim()
  const morningBriefingUz = String(parsed.morningBriefingUz ?? '').trim()
  let telegramSummary = String(parsed.telegramSummary ?? '').trim()

  if (!telegramSummary) {
    telegramSummary =
      hhEditorStepsRu.length > 0
        ? `HH rezyume tekshiruvi\nhh.ru da: ${hhEditorStepsRu.slice(0, 5).join('; ')}`
        : 'HH rezyume tekshiruvi\nhh.ru/applicant/my_resumes — rezyumeni yangilang.'
  }

  return {
    hhEditorStepsRu,
    syncJobBotProfileUz,
    suggestedResumeTitleRu:
      suggestedResumeTitleRu || 'Специалист (уточните в профиле Job Hunter Global)',
    morningBriefingUz:
      morningBriefingUz ||
      'Har kuni topshirishdan oldin hh.ru da rezyumeni tekshiring va Job Hunter Global profilini moslang.',
    telegramSummary,
  }
}

export type HhResumeAutofillPack = {
  /** Название резюме (hh.ru) */
  resumeTitleRu: string
  /** Блок «О себе» — professional Russian, 600–2200 chars */
  aboutRu: string
  /** Ключевые навыки — через запятую, как на hh */
  skillsLineRu: string
}

/**
 * Job Hunter Global profilidan hh.ru rezyume maydonlariga joylashtirish uchun tayyor matnlar (rus).
 * Faqat profil JSONidagi faktlar; o‘ylab topilgan ish joylari yo‘q.
 */
export async function generateHhResumeAutofillPack(
  profileJson: string,
): Promise<HhResumeAutofillPack> {
  if (!isLlmConfigured()) {
    throw new Error(AI_CFG_ERR)
  }
  const model = getChatModelName()
  const system = `You write content for HeadHunter (hh.ru) resume editor fields. Input is Job Hunter Global candidate JSON.

Output ONLY valid JSON (no markdown) with exactly these keys:
- "resumeTitleRu": string — short professional resume title in Russian (like job title + level), max 120 characters, no quotes inside.
- "aboutRu": string — "О себе" section: 600–2200 characters, Russian, professional, first person or neutral CV style. Summarize strengths, years of experience, stack, goals. Use ONLY facts from the JSON (companies, roles, skills, education). Do not invent employers or degrees.
- "skillsLineRu": string — key skills comma-separated in Russian or Latin tech terms as commonly written on hh (e.g. React, PostgreSQL, Docker), max 400 characters, derived from profile skills and experience.`

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: `Profile JSON:\n${profileJson.slice(0, 100_000)}`,
    },
  ]

  const text = await llmChatCompletion({
    model,
    messages,
    temperature: 0.35,
    response_format: { type: 'json_object' },
  })

  if (!text) throw new Error('AI javob bermadi')
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>
  } catch {
    const extracted = extractJsonObject(cleaned)
    if (!extracted) throw new Error('AI javobi JSON sifatida tahlil qilinmadi')
    parsed = extracted
  }

  const resumeTitleRu = String(parsed.resumeTitleRu ?? '').trim().slice(0, 200)
  const aboutRu = String(parsed.aboutRu ?? '').trim().slice(0, 4000)
  const skillsLineRu = String(parsed.skillsLineRu ?? '').trim().slice(0, 500)

  if (!resumeTitleRu || !aboutRu) {
    throw new Error('AI to‘liq paket qaytarmadi (title yoki about bo‘sh)')
  }

  return {
    resumeTitleRu,
    aboutRu,
    skillsLineRu: skillsLineRu || 'См. опыт в профиле',
  }
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>
  } catch {
    return null
  }
}

/**
 * Pochta matnidan tasdiqlash kodi yoki bir martalik «parol»ni ajratish (regex yetmasa).
 */
export async function extractVerificationCodeWithAi(emailBody: string): Promise<string | null> {
  if (!isLlmConfigured()) return null
  const model = getChatModelName()
  const slice = emailBody.slice(0, 14_000)
  const messages: ChatCompletionMessageParam[] = [
    {
      role: 'system',
      content:
        'You read email text for account verification. Output ONLY JSON: {"code":"123456"} or {"code":null} if no verification code/OTP/password is clearly present. Code is usually 4-8 digits, sometimes alphanumeric. Do not invent.',
    },
    { role: 'user', content: slice },
  ]
  try {
    const raw = await llmChatCompletion({
      model,
      messages,
      temperature: 0,
      response_format: { type: 'json_object' },
    })
    if (!raw) return null
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
    const o = JSON.parse(cleaned) as { code?: unknown }
    const c = o.code
    if (c == null) return null
    const s = typeof c === 'string' ? c.trim() : String(c).trim()
    if (!s || s.length > 32) return null
    return s
  } catch {
    return null
  }
}
