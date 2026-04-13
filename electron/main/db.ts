import { app } from 'electron'
import path from 'node:path'
import Database from 'better-sqlite3'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    const dir = app.getPath('userData')
    const file = path.join(dir, 'jobbot.sqlite')
    db = new Database(file)
    db.pragma('journal_mode = WAL')
    db.exec(`
      CREATE TABLE IF NOT EXISTS profile (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        json TEXT NOT NULL DEFAULT '{}',
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT OR IGNORE INTO profile (id, json) VALUES (1, '{}');

      CREATE TABLE IF NOT EXISTS sites (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'disconnected',
        note TEXT,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT OR IGNORE INTO sites (id, status) VALUES ('hh', 'disconnected');
      INSERT OR IGNORE INTO sites (id, status) VALUES ('linkedin', 'disconnected');
      INSERT OR IGNORE INTO sites (id, status) VALUES ('indeed', 'disconnected');
      INSERT OR IGNORE INTO sites (id, status) VALUES ('glassdoor', 'disconnected');
      INSERT OR IGNORE INTO sites (id, status) VALUES ('zarplata', 'disconnected');
    `)
  }
  return db
}

export function getProfileJson(): string {
  const row = getDb()
    .prepare('SELECT json FROM profile WHERE id = 1')
    .get() as { json: string } | undefined
  return row?.json ?? '{}'
}

export function saveProfileJson(json: string): void {
  getDb()
    .prepare(
      `UPDATE profile SET json = @json, updated_at = datetime('now') WHERE id = 1`,
    )
    .run({ json })
}

export type SiteRowStatus = 'disconnected' | 'pending' | 'connected' | 'error'

export function getSiteRow(id: string): {
  status: SiteRowStatus
  note: string | null
} {
  const row = getDb()
    .prepare('SELECT status, note FROM sites WHERE id = @id')
    .get({ id }) as { status: string; note: string | null } | undefined
  if (!row) return { status: 'disconnected', note: null }
  const s = row.status as SiteRowStatus
  return { status: s || 'disconnected', note: row.note }
}

export function setSiteRow(
  id: string,
  status: SiteRowStatus,
  note: string | null = null,
): void {
  getDb()
    .prepare(
      `INSERT INTO sites (id, status, note, updated_at)
       VALUES (@id, @status, @note, datetime('now'))
       ON CONFLICT(id) DO UPDATE SET
         status = excluded.status,
         note = excluded.note,
         updated_at = datetime('now')`,
    )
    .run({ id, status, note })
}
