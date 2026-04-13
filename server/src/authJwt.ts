import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'

const JWT_SECRET = () => process.env.JWT_SECRET?.trim() || ''

export type JobbotTokenClaims = { sub: number; login: string }

export function signUserToken(userId: number, login: string): string {
  const secret = JWT_SECRET()
  if (!secret) {
    throw new Error('JWT_SECRET .env da yo‘q')
  }
  return jwt.sign({ sub: userId, login }, secret, { expiresIn: '30d' })
}

export function verifyUserToken(token: string): JobbotTokenClaims | null {
  const secret = JWT_SECRET()
  if (!secret) return null
  try {
    const decoded = jwt.verify(token, secret)
    if (!decoded || typeof decoded !== 'object') return null
    const o = decoded as Record<string, unknown>
    const login = o.login
    if (typeof login !== 'string') return null
    const subRaw = o.sub
    const sub =
      typeof subRaw === 'number'
        ? subRaw
        : typeof subRaw === 'string'
          ? Number.parseInt(subRaw, 10)
          : NaN
    if (!Number.isFinite(sub)) return null
    return { sub, login }
  } catch {
    return null
  }
}

export function authBearerMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const h = req.headers.authorization
  const raw = typeof h === 'string' && h.startsWith('Bearer ') ? h.slice(7).trim() : ''
  if (!raw) {
    res.status(401).json({ error: 'Kirish talab qilinadi' })
    return
  }
  const p = verifyUserToken(raw)
  if (!p) {
    res.status(401).json({ error: 'Token yaroqsiz' })
    return
  }
  ;(req as Request & { jobbotUser?: JobbotTokenClaims }).jobbotUser = p
  next()
}

export function botSecretMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const expected = process.env.JOBBOT_BOT_SECRET?.trim()
  if (!expected) {
    res.status(503).json({
      error:
        'JOBBOT_BOT_SECRET serverda yo‘q. Loyiha ildizidagi .env ga qo‘shing (Telegram token alohida; API uchun maxfiy kalit kerak).',
    })
    return
  }
  const got = req.headers['x-jobbot-bot-secret']
  const s = typeof got === 'string' ? got.trim() : ''
  if (s !== expected) {
    res.status(403).json({ error: 'Ruxsat yo‘q' })
    return
  }
  next()
}
