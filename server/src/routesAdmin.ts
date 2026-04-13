import type { Express } from 'express'
import { getAdminSummary } from './authDb.js'
import { isAiConfigured, getChatModel } from './ai.js'
import { resolveLlmProvider } from './llmChat.js'

function validAdminKey(raw: unknown): boolean {
  const expected = process.env.ADMIN_PANEL_KEY?.trim()
  const received = typeof raw === 'string' ? raw.trim() : ''
  return Boolean(expected) && Boolean(received) && expected === received
}

export function registerAdminRoutes(app: Express): void {
  app.get('/api/admin/summary', (req, res) => {
    const accessKey = req.query.accessKey
    if (!validAdminKey(accessKey)) {
      res.status(403).json({ error: 'Admin kirish rad etildi' })
      return
    }

    const summary = getAdminSummary(10)
    res.json({
      ...summary,
      aiConfigured: isAiConfigured(),
      aiProvider: isAiConfigured() ? resolveLlmProvider() : null,
      aiModel: isAiConfigured() ? getChatModel() : null,
      backendTime: new Date().toISOString(),
    })
  })
}
