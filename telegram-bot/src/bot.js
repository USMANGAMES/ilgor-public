/**
 * JobBot Telegram — menyuli interfeys, obuna, referal.
 */
const path = require('node:path')
const fs = require('node:fs')
require('dotenv').config({ path: resolveRootEnv() })
const { Telegraf, Markup } = require('telegraf')

function resolveRootEnv() {
  const candidates = [
    path.join(__dirname, '..', '..', '.env'),
    path.join(__dirname, '..', '.env'),
    path.join(process.cwd(), '.env'),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return path.join(process.cwd(), '.env')
}

const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
const apiBase = (process.env.JOBBOT_API_BASE || 'http://127.0.0.1:3001').replace(/\/$/, '')
const botSecret = process.env.JOBBOT_BOT_SECRET?.trim()

if (!token) {
  console.error('[jobbot-telegram] TELEGRAM_BOT_TOKEN .env da yoq')
  process.exit(1)
}
if (!botSecret) {
  console.error('[jobbot-telegram] JOBBOT_BOT_SECRET .env da yoq')
  process.exit(1)
}

const bot = new Telegraf(token)
let botUsername = (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, '')

const sessions = new Map()

function clearSession(telegramUserId) {
  sessions.delete(telegramUserId)
}

class ApiError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function api(method, urlPath, body) {
  const headers = { 'X-Jobbot-Bot-Secret': botSecret }
  const init = { method, headers }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const r = await fetch(`${apiBase}${urlPath}`, init)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    throw new ApiError(r.status, String(data.error || `API ${r.status}`), data.code)
  }
  return data
}

async function apiRegister(telegramId, referralCode) {
  const body = { telegramId: String(telegramId) }
  if (referralCode) body.referralCode = referralCode
  return api('POST', '/api/bot/register', body)
}

async function apiProfile(telegramId) {
  const q = new URLSearchParams({ telegramId: String(telegramId) })
  return api('GET', `/api/bot/profile?${q}`)
}

async function apiApplications(telegramId) {
  const q = new URLSearchParams({ telegramId: String(telegramId) })
  return api('GET', `/api/bot/applications?${q}`)
}

async function apiResetPassword(telegramId) {
  return api('POST', '/api/bot/reset-password', { telegramId: String(telegramId) })
}

async function apiVerifyLogin(telegramId, login, password) {
  return api('POST', '/api/bot/verify-login', {
    telegramId: String(telegramId),
    login: login.trim(),
    password,
  })
}

async function apiDemoBonus(telegramId) {
  return api('POST', '/api/bot/subscription/demo', { telegramId: String(telegramId) })
}

function kbMain() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📋 hh.ru — qanday ulanish', 'm_hh_help')],
    [
      Markup.button.callback('👤 Kabinet', 'm_cab'),
      Markup.button.callback('📋 Topshirishlar', 'm_app'),
    ],
    [
      Markup.button.callback('💎 Obuna', 'm_sub'),
      Markup.button.callback('🎁 Referal', 'm_ref'),
    ],
    [Markup.button.callback('🛟 Yordam', 'm_help')],
  ])
}

function kbCancelWizard() {
  return Markup.inlineKeyboard([[Markup.button.callback('✖ Bekor', 'p_cancel')]])
}

function kbSub() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🎁 +30 kun (bepul sinov, 1 marta)', 's_demo')],
    [Markup.button.callback('« Orqaga', 'm_main')],
  ])
}

function kbCabinet() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('🔐 Login tekshirish', 'c_login')],
    [Markup.button.callback('🔑 Yangi parol', 'c_pass')],
    [Markup.button.callback('« Orqaga', 'm_main')],
  ])
}

async function showMain(ctx, edit = false) {
  const text = [
    '🎯 JobBot — AI ish topshirish yordamchisi',
    '',
    '1) hh.ru da royxatdan oting',
    '2) Desktop «Saytlar» -> brauzer orqali kiring',
    '3) Profilni toldiring -> AI agent ishga topshiradi',
    '',
    'Yangiliklar va topshirilgan ishlar shu yerga keladi.',
  ].join('\n')
  const extra = { ...kbMain() }
  try {
    if (edit && ctx.callbackQuery?.message) {
      await ctx.editMessageText(text, extra)
    } else {
      await ctx.reply(text, extra)
    }
  } catch {
    await ctx.reply(text, extra)
  }
}

function refLink(code) {
  const u = botUsername || 'jobbot'
  return `https://t.me/${u}?start=ref_${code}`
}

bot.start(async (ctx) => {
  const id = ctx.from?.id
  if (!id) {
    await ctx.reply('Telegram ID aniqlanmadi.')
    return
  }
  clearSession(id)
  const payload = (ctx.startPayload || '').trim()
  let referralCode = ''
  if (payload.toLowerCase().startsWith('ref_')) referralCode = payload.slice(4)
  else if (payload) referralCode = payload

  try {
    const data = await apiRegister(id, referralCode)
    if (data.isNew && data.password) {
      await ctx.reply(
        [
          '✅ Akkaunt yaratildi',
          `Login: ${data.login}`,
          `Parol: ${data.password}`,
          '',
          'Parol bir marta korsatiladi — saqlang.',
          'Desktop JobBot da shu login bilan kiring.',
          'hh.ru da alohida royxatdan oting.',
          '',
          'AI agent profilingiz asosida vakansiyalarga topshiradi.',
          'Topshirilgan ishlar havolalari shu botga keladi.',
          data.referralCode ? `Sizning ref-kodingiz: ${data.referralCode}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
      )
    } else if (!data.isNew) {
      await ctx.reply(
        [`Qayta xush kelibsiz!`, `Login: ${data.login}`, '', data.message || ''].join('\n'),
      )
    }
    await showMain(ctx, false)
  } catch (e) {
    await ctx.reply(`Xato: ${e instanceof Error ? e.message : String(e)}`)
  }
})

bot.command('menu', async (ctx) => {
  clearSession(ctx.from?.id)
  await showMain(ctx, false)
})

bot.command('buyruqlar', async (ctx) => {
  await ctx.reply(
    [
      'ℹ️ Buyruqlar',
      '/start — qayta ishga tushirish',
      '/menu — bosh menyu',
      '/bekor — forma bekor',
      '',
      'hh.ru ulanishi va AI agent: desktop «Saytlar» bolimi.',
    ].join('\n'),
    kbMain(),
  )
})

bot.command('bekor', async (ctx) => {
  const id = ctx.from?.id
  if (id) clearSession(id)
  await ctx.reply('Bekor qilindi.', kbMain())
})

bot.action('m_main', async (ctx) => {
  const id = ctx.from?.id
  if (id) clearSession(id)
  await ctx.answerCbQuery()
  await showMain(ctx, true)
})

bot.action('m_hh_help', async (ctx) => {
  await ctx.answerCbQuery()
  await ctx.editMessageText(
    [
      '📋 HeadHunter (hh.ru) + AI Agent',
      '',
      '1) Brauzerda https://hh.ru/account/signup — royxatdan oting.',
      '2) Desktop JobBot -> «Saytlar» -> «hh.ru ga kirish (brauzer)».',
      '3) Ochilgan brauzerda hh.ru ga kiring (kod/2FA qolda).',
      '4) Kirish tasdiqlangach, «Profil» da malumotlaringizni toliq toldiring.',
      '5) «AI Agent — ishga topshirish» tugmasini bosing.',
      '',
      'AI agent profilingiz asosida vakansiya qidiradi va topshiradi.',
      'Topshirilgan har bir ish havolasi shu botga yuboriladi.',
    ].join('\n'),
    Markup.inlineKeyboard([[Markup.button.callback('« Bosh menyuga', 'm_main')]]),
  )
})

bot.action('p_cancel', async (ctx) => {
  const id = ctx.from?.id
  if (id) clearSession(id)
  await ctx.answerCbQuery('Bekor qilindi')
  try {
    await ctx.editMessageText('Bekor qilindi.', kbMain())
  } catch {
    await ctx.reply('Bekor qilindi.', kbMain())
  }
})

bot.action('m_cab', async (ctx) => {
  await ctx.answerCbQuery()
  const id = ctx.from?.id
  if (!id) return
  try {
    const p = await apiProfile(id)
    const sub = p.subscriptionActive ? `faol (${p.subscriptionUntil || ''})` : 'tugagan'
    await ctx.editMessageText(
      ['👤 Kabinet', '', `JobBot login: ${p.login}`, `Obuna: ${sub}`].join('\n'),
      kbCabinet(),
    )
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbMain())
  }
})

bot.action('c_login', async (ctx) => {
  const id = ctx.from?.id
  if (!id) return
  await ctx.answerCbQuery()
  sessions.set(id, { step: 'kirish_login' })
  await ctx.reply('JobBot loginingizni yozing (jb_...):', kbCancelWizard())
})

bot.action('c_pass', async (ctx) => {
  const id = ctx.from?.id
  if (!id) return
  await ctx.answerCbQuery()
  try {
    const data = await apiResetPassword(id)
    await ctx.reply(
      [`Yangi parol yaratildi.`, `Login: ${data.login}`, `Parol: ${data.password}`].join('\n'),
      kbCabinet(),
    )
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbCabinet())
  }
})

bot.action('m_app', async (ctx) => {
  await ctx.answerCbQuery()
  const id = ctx.from?.id
  if (!id) return
  try {
    const data = await apiApplications(id)
    const items = data.items || []
    if (items.length === 0) {
      await ctx.editMessageText('Hali topshirish yozilmagan. AI agent profilingiz asosida ishga topshiradi — desktop dasturdan boshlang.', kbMain())
      return
    }
    const lines = items.slice(0, 12).map((row, i) => {
      const t = row.appliedAt || ''
      return `${i + 1}. ${row.site} — ${row.jobTitle} (${row.status}) ${t}`
    })
    let body = ['📋 Topshirishlar:', '', ...lines].join('\n')
    if (body.length > 3800) body = `${body.slice(0, 3790)}...`
    await ctx.editMessageText(body, kbMain())
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbMain())
  }
})

bot.action('m_sub', async (ctx) => {
  await ctx.answerCbQuery()
  const id = ctx.from?.id
  if (!id) return
  try {
    const p = await apiProfile(id)
    const until = p.subscriptionUntil || '—'
    const active = p.subscriptionActive
    const demo = p.demoBonusAvailable ? 'Mavjud (1 marta)' : 'Olingan'
    await ctx.editMessageText(
      [
        '💎 Obuna',
        '',
        active ? '✅ Holat: faol' : '⏳ Holat: tugagan yoki kutishda',
        `Tugash: ${until}`,
        '',
        '🎁 Har bir muvaffaqiyatli referal: sizga va dostingizga +7 kun.',
        `🆓 Qoshimcha sinov: ${demo}`,
        '',
        'Tez orada: Telegram Stars / tolov.',
      ].join('\n'),
      kbSub(),
    )
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbMain())
  }
})

bot.action('s_demo', async (ctx) => {
  const id = ctx.from?.id
  if (!id) return
  await ctx.answerCbQuery()
  try {
    const r = await apiDemoBonus(id)
    await ctx.reply(
      [`✅ ${r.message || 'Bonus qollandi'}`, `Yangi muddat: ${r.subscriptionUntil || ''}`].join('\n'),
      kbSub(),
    )
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbSub())
  }
})

bot.action('m_ref', async (ctx) => {
  await ctx.answerCbQuery()
  const id = ctx.from?.id
  if (!id) return
  try {
    const p = await apiProfile(id)
    const code = p.referralCode || '—'
    const link = code !== '—' ? refLink(code) : '(bot username .env da TELEGRAM_BOT_USERNAME)'
    const n = p.referralsCount ?? 0
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('JobBot — ish qidiruv yordamchisi')}`
    const rows = []
    if (code !== '—' && link.startsWith('http')) {
      rows.push([Markup.button.url('📤 Ulashish', shareUrl)])
    }
    rows.push([Markup.button.callback('« Orqaga', 'm_main')])
    await ctx.editMessageText(
      [
        '🎁 Referal dasturi',
        '',
        `Sizning kodingiz: ${code}`,
        `Havola:\n${link}`,
        '',
        `Taklif qilganlar: ${n}`,
        '',
        'Dost /start ni shu havola orqali bossa, ikkalangizga +7 kun obuna qoshiladi.',
      ].join('\n'),
      Markup.inlineKeyboard(rows),
    )
  } catch (e) {
    await ctx.reply(e instanceof Error ? e.message : 'Xato', kbMain())
  }
})

bot.action('m_help', async (ctx) => {
  await ctx.answerCbQuery()
  await ctx.editMessageText(
    [
      '🛟 Yordam',
      '',
      '• Desktop: JobBot login va parol (Telegram /start dan).',
      '• hh.ru: saytda royxatdan otish -> desktop brauzer orqali kirish.',
      '• AI agent: profil toldirilgach avtomatik ishga topshiradi.',
      '• Topshirilgan ishlar havolalari shu botga keladi.',
      '• Obuna: sinov muddati; referal va demo bonus.',
      '',
      '/menu — bosh menyu',
    ].join('\n'),
    kbMain(),
  )
})

bot.on('text', async (ctx, next) => {
  const id = ctx.from?.id
  if (!id) return next()
  const t = ctx.message.text.trim()
  if (t.startsWith('/')) return next()

  const s = sessions.get(id)
  if (!s) return next()

  if (s.step === 'kirish_login') {
    sessions.set(id, { step: 'kirish_pass', pendingLogin: t })
    await ctx.reply('Parolni yuboring:', kbCancelWizard())
    return
  }
  if (s.step === 'kirish_pass') {
    const login = s.pendingLogin || ''
    clearSession(id)
    try {
      const r = await apiVerifyLogin(id, login, t)
      await ctx.reply(
        ['✅ JobBot login tasdiqlandi.', `Login: ${r.login}`, '', 'Desktop «Saytlar» dan hh.ru ga kiring va AI agentni boshlang.'].join('\n'),
        kbMain(),
      )
    } catch (e) {
      await ctx.reply(e instanceof Error ? e.message : 'Xato', kbCabinet())
    }
    return
  }

  return next()
})

bot.launch().then(async () => {
  try {
    const me = await bot.telegram.getMe()
    botUsername = me.username
    console.log(`[jobbot-telegram] @${botUsername} ishlamoqda`)
  } catch {
    console.log('[jobbot-telegram] bot ishlamoqda (username aniqlanmadi)')
  }
  await bot.telegram.setMyCommands([
    { command: 'start', description: 'Boshlash / menyu' },
    { command: 'menu', description: 'Bosh menyu' },
    { command: 'buyruqlar', description: 'Buyruqlar royxati' },
    { command: 'bekor', description: 'Formani bekor qilish' },
  ])
})

process.once('SIGINT', () => bot.stop('SIGINT'))
process.once('SIGTERM', () => bot.stop('SIGTERM'))
