import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function dataDir(): string {
  const fromEnv = process.env.JOBBOT_SERVER_DATA_DIR?.trim()
  if (fromEnv) return fromEnv
  return path.join(__dirname, '..', 'data')
}

let db: Database.Database | null = null

export function getAuthDb(): Database.Database {
  const dir = dataDir()
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'jobbot-auth.sqlite')

  if (!db) {
    const conn = new Database(file)
    conn.pragma('journal_mode = WAL')
    conn.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        telegram_id TEXT NOT NULL UNIQUE,
        login TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        linked_email TEXT,
        imap_config_json TEXT,
        referral_code TEXT,
        referred_by_telegram_id TEXT,
        referrals_count INTEGER NOT NULL DEFAULT 0,
        subscription_until TEXT,
        demo_bonus_used INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        job_title TEXT NOT NULL DEFAULT '',
        company TEXT NOT NULL DEFAULT '',
        site TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'submitted',
        applied_at TEXT NOT NULL DEFAULT (datetime('now')),
        meta TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
      );
      CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id);
    `)
    db = conn
  }

  migrateUserColumns(db)
  return db
}

function migrateUserColumns(database: Database.Database) {
  const cols = database.prepare('PRAGMA table_info(users)').all() as { name: string }[]
  const names = new Set(cols.map((c) => c.name))

  const addCol = (col: string, ddl: string) => {
    if (names.has(col)) return
    try {
      database.exec(ddl)
      names.add(col)
    } catch (e) {
      console.warn(`[jobbot-db] ALTER ADD ${col}:`, e)
    }
  }

  addCol('linked_email', 'ALTER TABLE users ADD COLUMN linked_email TEXT')
  addCol('imap_config_json', 'ALTER TABLE users ADD COLUMN imap_config_json TEXT')
  /** UNIQUE ni ALTER da qo‘llab bo‘lmaydi — alohida indeks */
  addCol('referral_code', 'ALTER TABLE users ADD COLUMN referral_code TEXT')
  addCol('referred_by_telegram_id', 'ALTER TABLE users ADD COLUMN referred_by_telegram_id TEXT')
  addCol('referrals_count', 'ALTER TABLE users ADD COLUMN referrals_count INTEGER DEFAULT 0')
  addCol('subscription_until', 'ALTER TABLE users ADD COLUMN subscription_until TEXT')
  addCol('demo_bonus_used', 'ALTER TABLE users ADD COLUMN demo_bonus_used INTEGER DEFAULT 0')

  try {
    database.exec(
      'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL',
    )
  } catch {
    try {
      database.exec(
        'CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code)',
      )
    } catch {
      /* ignore */
    }
  }

  backfillUserExtras(database)
}

const REF_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789'

export function generateReferralCode(): string {
  let s = ''
  const buf = randomBytes(6)
  for (let i = 0; i < 6; i++) {
    s += REF_CHARS[buf[i]! % REF_CHARS.length]
  }
  return s
}

function backfillUserExtras(database: Database.Database) {
  const colNames = new Set(
    (database.prepare('PRAGMA table_info(users)').all() as { name: string }[]).map((c) => c.name),
  )
  if (!colNames.has('referral_code')) {
    console.warn('[jobbot-db] referral_code yo‘q — migratsiyani tekshiring')
    return
  }

  const rows = database.prepare(
    'SELECT id FROM users WHERE referral_code IS NULL OR trim(referral_code) = ?',
  ).all('') as { id: number }[]
  const upd = database.prepare('UPDATE users SET referral_code = ? WHERE id = ?')
  for (const r of rows) {
    for (let a = 0; a < 10; a++) {
      const code = generateReferralCode()
      try {
        upd.run(code, r.id)
        break
      } catch {
        /* UNIQUE */
      }
    }
  }
  if (colNames.has('subscription_until')) {
    database.exec(
      `UPDATE users SET subscription_until = datetime('now', '+14 days')
       WHERE subscription_until IS NULL OR trim(subscription_until) = ''`,
    )
  }
}

const LOGIN_CHARS = 'abcdefghijkmnpqrstuvwxyz23456789'

export function generateLogin(): string {
  let s = 'jb_'
  const buf = randomBytes(8)
  for (let i = 0; i < 8; i++) {
    s += LOGIN_CHARS[buf[i]! % LOGIN_CHARS.length]
  }
  return s
}

export function generatePasswordPlain(): string {
  return randomBytes(12).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 14)
    || randomBytes(8).toString('hex')
}

export type UserRow = {
  id: number
  telegram_id: string
  login: string
  password_hash: string
  linked_email: string | null
  imap_config_json: string | null
  referral_code: string | null
  referred_by_telegram_id: string | null
  referrals_count: number
  subscription_until: string | null
  demo_bonus_used: number
  created_at: string
}

export function findUserById(userId: number): UserRow | undefined {
  return getAuthDb()
    .prepare(
      'SELECT id, telegram_id, login, password_hash, linked_email, imap_config_json, referral_code, referred_by_telegram_id, referrals_count, subscription_until, demo_bonus_used, created_at FROM users WHERE id = ?',
    )
    .get(userId) as UserRow | undefined
}

export function findUserByTelegramId(telegramId: string): UserRow | undefined {
  const row = getAuthDb()
    .prepare(
      'SELECT id, telegram_id, login, password_hash, linked_email, imap_config_json, referral_code, referred_by_telegram_id, referrals_count, subscription_until, demo_bonus_used, created_at FROM users WHERE telegram_id = ?',
    )
    .get(telegramId) as UserRow | undefined
  return row
}

export function findUserByLogin(login: string): UserRow | undefined {
  const row = getAuthDb()
    .prepare(
      'SELECT id, telegram_id, login, password_hash, linked_email, imap_config_json, referral_code, referred_by_telegram_id, referrals_count, subscription_until, demo_bonus_used, created_at FROM users WHERE login = ?',
    )
    .get(login.trim()) as UserRow | undefined
  return row
}

export function createUser(telegramId: string, login: string, passwordHash: string): UserRow {
  const d = getAuthDb()
  let refCode = ''
  for (let a = 0; a < 12; a++) {
    refCode = generateReferralCode()
    try {
      const r = d
        .prepare(
          `INSERT INTO users (telegram_id, login, password_hash, subscription_until, referral_code, referrals_count, demo_bonus_used)
           VALUES (?, ?, ?, datetime('now', '+14 days'), ?, 0, 0)
           RETURNING id, telegram_id, login, password_hash, linked_email, imap_config_json, referral_code, referred_by_telegram_id, referrals_count, subscription_until, demo_bonus_used, created_at`,
        )
        .get(telegramId, login, passwordHash, refCode) as UserRow
      return r
    } catch {
      /* login yoki referral_code takrori */
    }
  }
  throw new Error('Foydalanuvchi yaratib bo‘lmadi')
}

export function findUserByReferralCode(raw: string): UserRow | undefined {
  const code = raw.replace(/^ref_/i, '').trim().toLowerCase()
  if (!code) return undefined
  const row = getAuthDb()
    .prepare(
      'SELECT id, telegram_id, login, password_hash, linked_email, imap_config_json, referral_code, referred_by_telegram_id, referrals_count, subscription_until, demo_bonus_used, created_at FROM users WHERE lower(referral_code) = ?',
    )
    .get(code) as UserRow | undefined
  return row
}

export function setUserReferredBy(userId: number, referrerTelegramId: string): void {
  getAuthDb()
    .prepare(
      'UPDATE users SET referred_by_telegram_id = ? WHERE id = ? AND referred_by_telegram_id IS NULL',
    )
    .run(referrerTelegramId, userId)
}

export function incrementReferralsCount(referrerUserId: number): void {
  getAuthDb()
    .prepare(
      'UPDATE users SET referrals_count = COALESCE(referrals_count, 0) + 1 WHERE id = ?',
    )
    .run(referrerUserId)
}

export function addSubscriptionDays(userId: number, days: number): void {
  const d = getAuthDb()
  const row = d
    .prepare('SELECT subscription_until FROM users WHERE id = ?')
    .get(userId) as { subscription_until: string | null } | undefined
  if (!row) return
  const now = Date.now()
  const base =
    row.subscription_until && new Date(row.subscription_until).getTime() > now
      ? new Date(row.subscription_until)
      : new Date()
  base.setUTCDate(base.getUTCDate() + days)
  d.prepare('UPDATE users SET subscription_until = ? WHERE id = ?').run(base.toISOString(), userId)
}

export function isSubscriptionActive(row: Pick<UserRow, 'subscription_until'>): boolean {
  if (!row.subscription_until?.trim()) return false
  return new Date(row.subscription_until).getTime() > Date.now()
}

export function applyDemoBonus(userId: number): boolean {
  const d = getAuthDb()
  const row = d.prepare('SELECT demo_bonus_used FROM users WHERE id = ?').get(userId) as
    | { demo_bonus_used: number }
    | undefined
  if (!row || row.demo_bonus_used) return false
  addSubscriptionDays(userId, 30)
  d.prepare('UPDATE users SET demo_bonus_used = 1 WHERE id = ?').run(userId)
  return true
}

export function updateUserPassword(userId: number, passwordHash: string): void {
  getAuthDb()
    .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
    .run(passwordHash, userId)
}

export function updateUserMailbox(
  userId: number,
  linkedEmail: string,
  imapConfigJson: string | null,
): void {
  getAuthDb()
    .prepare('UPDATE users SET linked_email = ?, imap_config_json = ? WHERE id = ?')
    .run(linkedEmail.trim(), imapConfigJson, userId)
}

export type ImapConfigStored = {
  host: string
  port: number
  user: string
  password: string
  secure: boolean
}

export function parseImapConfig(json: string | null): ImapConfigStored | null {
  if (!json?.trim()) return null
  try {
    const o = JSON.parse(json) as Record<string, unknown>
    const host = typeof o.host === 'string' ? o.host.trim() : ''
    const user = typeof o.user === 'string' ? o.user.trim() : ''
    const password = typeof o.password === 'string' ? o.password : ''
    const port =
      typeof o.port === 'number' && Number.isFinite(o.port) ? o.port : 993
    const secure = o.secure !== false
    if (!host || !user || !password) return null
    return { host, port, user, password, secure }
  } catch {
    return null
  }
}

export type ApplicationRow = {
  id: number
  user_id: number
  job_title: string
  company: string
  site: string
  status: string
  applied_at: string
  meta: string | null
}

export function listApplicationsByUserId(userId: number, limit = 50): ApplicationRow[] {
  return getAuthDb()
    .prepare(
      'SELECT id, user_id, job_title, company, site, status, applied_at, meta FROM applications WHERE user_id = ? ORDER BY applied_at DESC LIMIT ?',
    )
    .all(userId, limit) as ApplicationRow[]
}

export function insertApplication(
  userId: number,
  input: { jobTitle: string; company: string; site: string; status?: string; meta?: string | null },
): ApplicationRow {
  const row = getAuthDb()
    .prepare(
      `INSERT INTO applications (user_id, job_title, company, site, status, meta)
       VALUES (?, ?, ?, ?, ?, ?)
       RETURNING id, user_id, job_title, company, site, status, applied_at, meta`,
    )
    .get(
      userId,
      input.jobTitle,
      input.company,
      input.site,
      input.status ?? 'submitted',
      input.meta ?? null,
    ) as ApplicationRow
  return row
}

export function getAdminSummary(limit = 8): {
  usersTotal: number
  applicationsTotal: number
  latestUsers: Array<{
    id: number
    login: string
    telegram_id: string
    created_at: string
    referrals_count: number
  }>
  latestApplications: Array<{
    id: number
    user_id: number
    job_title: string
    company: string
    site: string
    status: string
    applied_at: string
  }>
} {
  const database = getAuthDb()
  const usersTotal =
    (database.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number })
      .count || 0
  const applicationsTotal =
    (
      database.prepare('SELECT COUNT(*) as count FROM applications').get() as {
        count: number
      }
    ).count || 0

  const latestUsers = database
    .prepare(
      `SELECT id, login, telegram_id, created_at, referrals_count
       FROM users
       ORDER BY datetime(created_at) DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number
    login: string
    telegram_id: string
    created_at: string
    referrals_count: number
  }>

  const latestApplications = database
    .prepare(
      `SELECT id, user_id, job_title, company, site, status, applied_at
       FROM applications
       ORDER BY datetime(applied_at) DESC
       LIMIT ?`,
    )
    .all(limit) as Array<{
    id: number
    user_id: number
    job_title: string
    company: string
    site: string
    status: string
    applied_at: string
  }>

  return {
    usersTotal,
    applicationsTotal,
    latestUsers,
    latestApplications,
  }
}
