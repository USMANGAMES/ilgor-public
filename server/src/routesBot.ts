import type { Express, Request } from 'express'
import bcrypt from 'bcryptjs'
import {
  addSubscriptionDays,
  applyDemoBonus,
  createUser,
  findUserById,
  findUserByReferralCode,
  findUserByTelegramId,
  generateLogin,
  generatePasswordPlain,
  incrementReferralsCount,
  isSubscriptionActive,
  listApplicationsByUserId,
  setUserReferredBy,
  updateUserPassword,
  type UserRow,
} from './authDb.js'
import {
  authBearerMiddleware,
  type JobbotTokenClaims,
  botSecretMiddleware,
} from './authJwt.js'

function telegramIdFromBody(req: Request): string | null {
  const raw = req.body?.telegramId ?? req.body?.telegram_id
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(Math.trunc(raw))
  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  return null
}

export function registerBotRoutes(app: Express): void {
  app.post('/api/bot/register', botSecretMiddleware, async (req, res) => {
    try {
      const tid = telegramIdFromBody(req)
      if (!tid) {
        res.status(400).json({ error: 'telegramId kerak' })
        return
      }

      const existing = findUserByTelegramId(tid)
      if (existing) {
        res.json({
          isNew: false,
          login: existing.login,
          password: null as string | null,
          message:
            'Akkaunt allaqachon yaratilgan. Parol faqat birinchi marta ko‘rsatiladi — desktop dasturda shu login bilan kiring.',
        })
        return
      }

      const refRaw = req.body?.referralCode ?? req.body?.ref
      const referralCode =
        typeof refRaw === 'string' ? refRaw.replace(/^ref_/i, '').trim() : ''

      const plain = generatePasswordPlain()
      const hash = bcrypt.hashSync(plain, 10)
      let login = ''
      let newUser: UserRow | null = null
      let lastErr: Error | null = null
      for (let attempt = 0; attempt < 8; attempt++) {
        login = generateLogin()
        try {
          newUser = createUser(tid, login, hash)
          lastErr = null
          break
        } catch (e) {
          lastErr = e instanceof Error ? e : new Error(String(e))
        }
      }
      if (lastErr || !newUser) {
        res.status(500).json({ error: lastErr?.message || 'Ro‘yxatdan o‘tishda xato' })
        return
      }

      if (referralCode) {
        const refUser = findUserByReferralCode(referralCode)
        if (refUser && refUser.telegram_id !== tid) {
          setUserReferredBy(newUser.id, refUser.telegram_id)
          incrementReferralsCount(refUser.id)
          addSubscriptionDays(refUser.id, 7)
          addSubscriptionDays(newUser.id, 7)
        }
      }

      res.status(201).json({
        isNew: true,
        login,
        password: plain,
        referralCode: newUser.referral_code,
        message:
          'Job Hunter Global desktop dasturida shu login va parol bilan kiring. Parolni xavfsiz joyda saqlang.',
      })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Server xatosi'
      res.status(500).json({ error: message })
    }
  })

  app.post('/api/bot/reset-password', botSecretMiddleware, async (req, res) => {
    try {
      const tid = telegramIdFromBody(req)
      if (!tid) {
        res.status(400).json({ error: 'telegramId kerak' })
        return
      }
      const row = findUserByTelegramId(tid)
      if (!row) {
        res.status(404).json({ error: 'Foydalanuvchi topilmadi — avval /start' })
        return
      }
      const plain = generatePasswordPlain()
      const hash = bcrypt.hashSync(plain, 10)
      updateUserPassword(row.id, hash)
      res.json({
        login: row.login,
        password: plain,
        message: 'Yangi parol yaratildi. Eski parol bekor qilindi.',
      })
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Server xatosi'
      res.status(500).json({ error: message })
    }
  })

  app.get('/api/bot/profile', botSecretMiddleware, (req, res) => {
    const q = req.query.telegramId ?? req.query.telegram_id
    const tid =
      typeof q === 'string' && q.trim()
        ? q.trim()
        : typeof q === 'number'
          ? String(q)
          : ''
    if (!tid) {
      res.status(400).json({ error: 'telegramId kerak' })
      return
    }
    const user = findUserByTelegramId(tid)
    if (!user) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' })
      return
    }
    res.json({
      login: user.login,
      subscriptionActive: isSubscriptionActive(user),
      subscriptionUntil: user.subscription_until,
      referralCode: user.referral_code,
      referralsCount: user.referrals_count ?? 0,
      hasReferrer: Boolean(user.referred_by_telegram_id),
      demoBonusAvailable: !user.demo_bonus_used,
    })
  })

  app.post('/api/bot/subscription/demo', botSecretMiddleware, (req, res) => {
    const tid = telegramIdFromBody(req)
    if (!tid) {
      res.status(400).json({ error: 'telegramId kerak' })
      return
    }
    const row = findUserByTelegramId(tid)
    if (!row) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' })
      return
    }
    const ok = applyDemoBonus(row.id)
    if (!ok) {
      res.status(400).json({ error: 'Qo‘shimcha demo bonus allaqachon olingan' })
      return
    }
    const u = findUserByTelegramId(tid)
    res.json({
      ok: true,
      subscriptionUntil: u?.subscription_until,
      message: '+30 kun Pro sinov muddati qo‘shildi.',
    })
  })

  app.get('/api/bot/applications', botSecretMiddleware, (req, res) => {
    const q = req.query.telegramId ?? req.query.telegram_id
    const tid =
      typeof q === 'string' && q.trim()
        ? q.trim()
        : typeof q === 'number'
          ? String(q)
          : ''
    if (!tid) {
      res.status(400).json({ error: 'telegramId query kerak' })
      return
    }
    const user = findUserByTelegramId(tid)
    if (!user) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' })
      return
    }
    const rows = listApplicationsByUserId(user.id, 30)
    res.json({
      login: user.login,
      items: rows.map((r) => ({
        jobTitle: r.job_title,
        company: r.company,
        site: r.site,
        status: r.status,
        appliedAt: r.applied_at,
      })),
    })
  })

  app.post('/api/bot/notify', authBearerMiddleware, async (req, res) => {
    const claims = (req as Request & { jobbotUser: JobbotTokenClaims }).jobbotUser
    const user = findUserById(claims.sub)
    if (!user) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' })
      return
    }
    const type = typeof req.body?.type === 'string' ? req.body.type : ''
    const message = typeof req.body?.message === 'string' ? req.body.message : ''
    const url = typeof req.body?.url === 'string' ? req.body.url : undefined
    if (!type || !message) {
      res.status(400).json({ error: 'type va message kerak' })
      return
    }
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim()
    const telegramId = user.telegram_id
    if (!botToken || !telegramId) {
      res.json({ ok: true, sent: false })
      return
    }
    try {
      let text = message
      if (url) text += `\n${url}`
      const tgRes = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: telegramId,
            text,
            disable_web_page_preview: type !== 'job_applied',
          }),
        },
      )
      const tgData = (await tgRes.json()) as { ok?: boolean }
      res.json({ ok: true, sent: tgData.ok === true })
    } catch {
      res.json({ ok: true, sent: false })
    }
  })

  app.post('/api/bot/verify-login', botSecretMiddleware, (req, res) => {
    const tid = telegramIdFromBody(req)
    const login = typeof req.body?.login === 'string' ? req.body.login.trim() : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    if (!tid || !login || !password) {
      res.status(400).json({ error: 'telegramId, login, password kerak' })
      return
    }
    const row = findUserByTelegramId(tid)
    if (!row) {
      res.status(404).json({ error: 'Telegram akkaunt bog‘lanmagan — avval /start' })
      return
    }
    if (row.login !== login) {
      res.status(401).json({ error: 'Login bu Telegram akkauntga tegishli emas' })
      return
    }
    const ok = bcrypt.compareSync(password, row.password_hash)
    if (!ok) {
      res.status(401).json({ error: 'Parol noto‘g‘ri' })
      return
    }
    res.json({
      ok: true,
      login: row.login,
    })
  })
}
