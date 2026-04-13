const DEFAULT_HANDLE = 'mafiacardlsbot'

export function sanitizeTelegramBotHandle(raw: string): string {
  const input = raw.trim()
  if (!input) return DEFAULT_HANDLE

  const fromUrl = input.match(
    /(?:https?:\/\/)?(?:t\.me|telegram\.me)\/@?([A-Za-z0-9_]{4,32})/i,
  )
  if (fromUrl?.[1]) return fromUrl[1]

  let cleaned = input
  try {
    cleaned = decodeURIComponent(cleaned)
  } catch {
    /* keep original */
  }

  cleaned = cleaned.replace(/^\/+/, '').replace(/^@/, '')
  cleaned = cleaned.split(/[?\s#(]/)[0]?.trim() ?? ''
  cleaned = cleaned.replace(/[^A-Za-z0-9_]/g, '')

  if (/^[A-Za-z0-9_]{4,32}$/.test(cleaned)) return cleaned
  return DEFAULT_HANDLE
}

export function resolveTelegramBotWebLink(): string {
  const rawUrl = process.env.TELEGRAM_BOT_URL?.trim() || ''
  if (rawUrl) {
    const slug = sanitizeTelegramBotHandle(rawUrl)
    return `https://t.me/${slug}`
  }

  const fromEnv = process.env.TELEGRAM_BOT_USERNAME?.trim() || DEFAULT_HANDLE
  const handle = sanitizeTelegramBotHandle(fromEnv)
  return `https://t.me/${handle}`
}
