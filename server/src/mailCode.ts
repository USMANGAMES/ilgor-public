import { ImapFlow } from 'imapflow'
import type { FetchMessageObject } from 'imapflow'

export type ImapFetchInput = {
  host: string
  port?: number
  user: string
  password: string
  /** default true */
  secure?: boolean
  /** filter: from contains (case-insensitive) */
  fromContains?: string
  /** only messages newer than this many minutes */
  sinceMinutes?: number
}

const CODE_RE = /\b(\d{4,8})\b/g

/** Katta yoki nosoz xatlarda FETCH «Command failed» bermasligi uchun hajm cheklovi. */
const FETCH_ENVELOPE_SOURCE = {
  envelope: true,
  source: { maxLength: 200_000 },
} as const

type MsgRef = { uid: number } | { seq: number }

async function listRecentRefs(
  client: ImapFlow,
  since: Date,
  limit: number,
): Promise<MsgRef[]> {
  try {
    const uids = await client.search({ since }, { uid: true })
    const list = Array.isArray(uids) ? [...uids].sort((a, b) => Number(b) - Number(a)) : []
    return list.slice(0, limit).map((uid) => ({ uid }))
  } catch {
    const mb = client.mailbox
    const exists = mb === false ? 0 : Number(mb.exists ?? 0)
    const out: MsgRef[] = []
    for (let i = 0; i < Math.min(limit, exists); i++) {
      out.push({ seq: exists - i })
    }
    return out
  }
}

async function fetchOneByRef(
  client: ImapFlow,
  ref: MsgRef,
): Promise<FetchMessageObject | null> {
  try {
    if ('uid' in ref) {
      const m = await client.fetchOne(ref.uid, FETCH_ENVELOPE_SOURCE, { uid: true })
      return m ? m : null
    }
    const m = await client.fetchOne(String(ref.seq), FETCH_ENVELOPE_SOURCE, { uid: false })
    return m ? m : null
  } catch {
    return null
  }
}

function extractCodes(text: string): string[] {
  const out: string[] = []
  let m: RegExpExecArray | null
  const re = new RegExp(CODE_RE.source, 'g')
  while ((m = re.exec(text)) !== null) {
    const c = m[1]
    if (c && c.length >= 4 && c.length <= 8) out.push(c)
  }
  return out
}

/**
 * Opens IMAP, reads recent INBOX messages (newest first), returns first plausible numeric code from body.
 */
export async function fetchLatestEmailCode(
  input: ImapFetchInput,
): Promise<{ code: string | null; subject?: string; from?: string; hint?: string }> {
  const port = input.port ?? 993
  const secure = input.secure !== false
  const sinceMin = Math.min(Math.max(input.sinceMinutes ?? 60, 5), 24 * 60)

  const client = new ImapFlow({
    host: input.host,
    port,
    secure,
    auth: { user: input.user, pass: input.password },
    logger: false,
  })

  try {
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')
    try {
      const since = new Date(Date.now() - sinceMin * 60 * 1000)
      const take = await listRecentRefs(client, since, 25)

      for (const ref of take) {
        const msg = await fetchOneByRef(client, ref)
        if (!msg) continue
        const env = msg.envelope
        const from = env?.from?.[0]
          ? `${env.from[0].name || ''} ${env.from[0].address || ''}`.trim()
          : ''
        const subject = env?.subject || ''

        if (input.fromContains != null && String(input.fromContains).trim()) {
          const needle = String(input.fromContains).toLowerCase()
          if (!from.toLowerCase().includes(needle) && !subject.toLowerCase().includes(needle)) {
            continue
          }
        }

        const buf = msg.source
        const text = buf ? buf.toString('utf8') : ''
        const codes = extractCodes(text)
        if (codes.length > 0) {
          return { code: codes[0]!, subject, from }
        }
      }

      return {
        code: null,
        hint: 'So‘nggi xabarlarda kod topilmadi (filt yoki vaqtni tekshiring).',
      }
    } finally {
      lock.release()
    }
  } finally {
    await client.logout().catch(() => {})
  }
}

/** Eng so‘nggi mos kelgan xabarning to‘liq matni (AI uchun). */
export async function fetchLatestInboxMessageBody(
  input: ImapFetchInput,
): Promise<{ text: string; subject: string; from: string } | null> {
  const port = input.port ?? 993
  const secure = input.secure !== false
  const sinceMin = Math.min(Math.max(input.sinceMinutes ?? 60, 5), 24 * 60)

  const client = new ImapFlow({
    host: input.host,
    port,
    secure,
    auth: { user: input.user, pass: input.password },
    logger: false,
  })

  try {
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')
    try {
      const since = new Date(Date.now() - sinceMin * 60 * 1000)
      const take = await listRecentRefs(client, since, 15)

      for (const ref of take) {
        const msg = await fetchOneByRef(client, ref)
        if (!msg) continue
        const env = msg.envelope
        const from = env?.from?.[0]
          ? `${env.from[0].name || ''} ${env.from[0].address || ''}`.trim()
          : ''
        const subject = env?.subject || ''

        if (input.fromContains != null && String(input.fromContains).trim()) {
          const needle = String(input.fromContains).toLowerCase()
          if (!from.toLowerCase().includes(needle) && !subject.toLowerCase().includes(needle)) {
            continue
          }
        }

        const buf = msg.source
        const text = buf ? buf.toString('utf8').slice(0, 48_000) : ''
        if (text.length > 0) return { text, subject, from }
      }
      return null
    } finally {
      lock.release()
    }
  } finally {
    await client.logout().catch(() => {})
  }
}
