import type { Express, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import {
  insertApplication,
  listApplicationsByUserId,
  findUserByLogin,
} from './authDb.js'
import {
  authBearerMiddleware,
  signUserToken,
  type JobbotTokenClaims,
} from './authJwt.js'
function userFromReq(req: Request): JobbotTokenClaims {
  return (req as Request & { jobbotUser: JobbotTokenClaims }).jobbotUser
}

export function registerUserRoutes(app: Express): void {
  app.post('/api/auth/login', async (req, res) => {
    try {
      const login = typeof req.body?.login === 'string' ? req.body.login.trim() : ''
      const password =
        typeof req.body?.password === 'string' ? req.body.password : ''
      if (!login || !password) {
        res.status(400).json({ error: 'Login va parol kerak' })
        return
      }
      const row = findUserByLogin(login)
      if (!row) {
        res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' })
        return
      }
      const ok = bcrypt.compareSync(password, row.password_hash)
      if (!ok) {
        res.status(401).json({ error: 'Login yoki parol noto‘g‘ri' })
        return
      }
      const token = signUserToken(row.id, row.login)
      res.json({
        token,
        user: { id: row.id, login: row.login, telegramId: row.telegram_id },
      })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Server xatosi'
      res.status(500).json({ error: message })
    }
  })

  app.get('/api/applications', authBearerMiddleware, (req, res) => {
    const u = userFromReq(req)
    const rows = listApplicationsByUserId(u.sub)
    res.json({
      items: rows.map((r) => ({
        id: r.id,
        jobTitle: r.job_title,
        company: r.company,
        site: r.site,
        status: r.status,
        appliedAt: r.applied_at,
      })),
    })
  })

  app.post('/api/applications', authBearerMiddleware, (req, res) => {
    const u = userFromReq(req)
    const jobTitle = String(req.body?.jobTitle ?? '').trim() || '—'
    const company = String(req.body?.company ?? '').trim() || '—'
    const site = String(req.body?.site ?? '').trim() || '—'
    const status = String(req.body?.status ?? 'submitted').trim() || 'submitted'
    const meta =
      req.body?.meta === undefined || req.body?.meta === null
        ? null
        : typeof req.body.meta === 'string'
          ? req.body.meta
          : JSON.stringify(req.body.meta)
    const row = insertApplication(u.sub, { jobTitle, company, site, status, meta })
    res.status(201).json({
      id: row.id,
      jobTitle: row.job_title,
      company: row.company,
      site: row.site,
      status: row.status,
      appliedAt: row.applied_at,
    })
  })
}
