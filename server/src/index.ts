import cors from 'cors'
import express from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import {
  auditProfileForHeadHunter,
  desktopVisionPlanner,
  generateCoverLetter,
  generateCvDraft,
  getChatModel,
  hhResumeMorningReview,
  generateHhResumeAutofillPack,
  hhResumeVisionPlanner,
  hhVisionClickPoint,
  isAiConfigured,
  parseProfileFromText,
} from './ai.js'
import { resolveLlmProvider } from './llmChat.js'
import { normalizeUserProfileDTO } from './profileShape.js'
import { getAuthDb } from './authDb.js'
import { registerBotRoutes } from './routesBot.js'
import { registerAdminRoutes } from './routesAdmin.js'
import { registerUserRoutes } from './routesUser.js'

function loadEnv() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const repoRoot = path.join(__dirname, '..', '..')
  const paths: string[] = []
  const add = (p: string) => {
    const abs = path.resolve(p)
    if (!paths.includes(abs)) paths.push(abs)
  }
  add(path.join(repoRoot, '.env'))
  add(path.join(process.cwd(), '.env'))
  add(path.join(process.cwd(), '..', '.env'))

  let loadedAny = false
  for (const abs of paths) {
    if (!existsSync(abs)) continue
    dotenv.config({ path: abs, override: loadedAny })
    loadedAny = true
  }
  if (!loadedAny) dotenv.config()
}

loadEnv()

try {
  getAuthDb()
} catch (e) {
  console.warn('[jobbot-api] auth DB init:', e)
}

const app = express()
const PORT = Number(process.env.PORT) || 3001

app.use(
  cors({
    origin: true,
    credentials: true,
  }),
)
app.use(express.json({ limit: '12mb' }))

registerUserRoutes(app)
registerBotRoutes(app)
registerAdminRoutes(app)

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.join(__dirname, '..', 'public')
app.use(express.static(publicDir))

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'jobbot-api', time: new Date().toISOString() })
})

app.get('/api/ai/status', (_req, res) => {
  res.json({
    configured: isAiConfigured(),
    provider: isAiConfigured() ? resolveLlmProvider() : null,
    model: isAiConfigured() ? getChatModel() : '',
  })
})

app.post('/api/ai/cv-draft', async (req, res) => {
  try {
    const body = req.body as {
      profileJson?: string
      jobDescription?: string
      language?: string
    }
    const jobDescription = body.jobDescription?.trim()
    const profileJson = body.profileJson?.trim()
    if (!jobDescription) {
      res.status(400).json({ error: 'jobDescription majburiy' })
      return
    }
    if (!profileJson) {
      res.status(400).json({ error: 'profileJson majburiy' })
      return
    }
    const markdown = await generateCvDraft({
      profileJson,
      jobDescription,
      language: body.language,
    })
    res.json({ markdown })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/hh-vision-click', async (req, res) => {
  try {
    const body = req.body as {
      imageBase64?: string
      instruction?: string
    }
    const imageBase64 = body.imageBase64?.trim()
    const instruction = body.instruction?.trim()
    if (!imageBase64 || !instruction) {
      res.status(400).json({ error: 'imageBase64 va instruction majburiy' })
      return
    }
    const point = await hhVisionClickPoint({ imageBase64, instruction })
    if (!point) {
      res.status(422).json({ error: 'Vision javob bermadi yoki nuqta aniqlanmadi' })
      return
    }
    res.json({
      nx: point.nx,
      ny: point.ny,
      confidence: point.confidence,
    })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/desktop-vision-plan', async (req, res) => {
  try {
    const body = req.body as {
      imageBase64?: string
      goal?: string
      history?: string[]
      stepIndex?: number
      maxSteps?: number
    }
    const imageBase64 = body.imageBase64?.trim()
    const goal = body.goal?.trim()
    if (!imageBase64 || !goal) {
      res.status(400).json({ error: 'imageBase64 va goal majburiy' })
      return
    }
    const history = Array.isArray(body.history)
      ? body.history.map((x) => String(x)).slice(-12)
      : []
    const plan = await desktopVisionPlanner({
      imageBase64,
      goal,
      history,
      stepIndex:
        typeof body.stepIndex === 'number' && Number.isFinite(body.stepIndex)
          ? Math.max(0, body.stepIndex)
          : 0,
      maxSteps:
        typeof body.maxSteps === 'number' && Number.isFinite(body.maxSteps)
          ? Math.max(1, Math.min(80, body.maxSteps))
          : 20,
    })
    if (!plan) {
      res.status(422).json({ error: 'Desktop planner javob bermadi' })
      return
    }
    res.json(plan)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/cover-letter', async (req, res) => {
  try {
    const body = req.body as {
      profileJson?: string
      jobTitle?: string
      jobSnippet?: string
      jobDescription?: string
    }
    const profileJson = body.profileJson?.trim()
    const jobTitle = body.jobTitle?.trim()
    if (!profileJson || !jobTitle) {
      res.status(400).json({ error: 'profileJson va jobTitle majburiy' })
      return
    }
    const letter = await generateCoverLetter({
      profileJson,
      jobTitle,
      jobSnippet: body.jobSnippet?.trim() || '',
      jobDescription: body.jobDescription?.trim() || undefined,
    })
    res.json({ letter })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/hh-resume-morning-review', async (req, res) => {
  try {
    const profileJson = (req.body as { profileJson?: string })?.profileJson?.trim()
    if (!profileJson) {
      res.status(400).json({ error: 'profileJson majburiy' })
      return
    }
    const review = await hhResumeMorningReview(profileJson)
    res.json(review)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/hh-resume-vision-plan', async (req, res) => {
  try {
    const body = req.body as {
      imageBase64?: string
      pageUrl?: string
      stepIndex?: number
      maxSteps?: number
      filledFields?: string[]
      resumeTitlePreview?: string
      aboutPreview?: string
      skillsPreview?: string
    }
    const imageBase64 = body.imageBase64?.trim()
    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 majburiy' })
      return
    }
    const filledRaw = Array.isArray(body.filledFields) ? body.filledFields : []
    const allowed = new Set(['resumeTitle', 'about', 'skills'])
    const filledFields = filledRaw.filter(
      (x): x is 'resumeTitle' | 'about' | 'skills' =>
        typeof x === 'string' && allowed.has(x),
    )
    const plan = await hhResumeVisionPlanner({
      imageBase64,
      pageUrl: typeof body.pageUrl === 'string' ? body.pageUrl : '',
      stepIndex:
        typeof body.stepIndex === 'number' && Number.isFinite(body.stepIndex)
          ? Math.max(0, body.stepIndex)
          : 0,
      maxSteps:
        typeof body.maxSteps === 'number' &&
        Number.isFinite(body.maxSteps) &&
        body.maxSteps > 0
          ? Math.min(80, body.maxSteps)
          : 40,
      filledFields,
      resumeTitlePreview: String(body.resumeTitlePreview ?? '').trim(),
      aboutPreview: String(body.aboutPreview ?? '').trim(),
      skillsPreview: String(body.skillsPreview ?? '').trim(),
    })
    if (!plan) {
      res.status(422).json({ error: 'Vision planner javob bermadi' })
      return
    }
    res.json(plan)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/hh-resume-autofill-pack', async (req, res) => {
  try {
    const profileJson = (req.body as { profileJson?: string })?.profileJson?.trim()
    if (!profileJson) {
      res.status(400).json({ error: 'profileJson majburiy' })
      return
    }
    const pack = await generateHhResumeAutofillPack(profileJson)
    res.json(pack)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/profile-hh-audit', async (req, res) => {
  try {
    const profileJson = (req.body as { profileJson?: string })?.profileJson?.trim()
    if (!profileJson) {
      res.status(400).json({ error: 'profileJson majburiy' })
      return
    }
    const audit = await auditProfileForHeadHunter(profileJson)
    res.json(audit)
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

app.post('/api/ai/parse-profile', async (req, res) => {
  try {
    const rawText = (req.body as { rawText?: string })?.rawText?.trim()
    if (!rawText) {
      res.status(400).json({ error: 'rawText majburiy' })
      return
    }
    const parsed = await parseProfileFromText(rawText)
    const profile = normalizeUserProfileDTO(parsed)
    res.json({ profile })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Server xatosi'
    res.status(500).json({ error: message })
  }
})

const bindHost =
  process.env.JOBBOT_BIND_HOST?.trim() ||
  (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')

app.listen(PORT, bindHost, () => {
  console.log(`[jobbot-api] http://${bindHost}:${PORT}`)
  if (!process.env.JWT_SECRET?.trim()) {
    console.warn('[jobbot-api] JWT_SECRET yo‘q — /api/auth/login ishlamaydi')
  }
  if (!process.env.JOBBOT_BOT_SECRET?.trim()) {
    console.warn(
      '[jobbot-api] JOBBOT_BOT_SECRET yo‘q — Telegram /api/bot/* ishlamaydi (loyiha ildizidagi .env)',
    )
  }
})
