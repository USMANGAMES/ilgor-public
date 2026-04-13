/**
 * IMAP xatolarini foydalanuvchiga tushunarli matnga aylantirish (Gmail, va hokazo).
 */

function rawImapErrorText(e: unknown): string {
  let message = e instanceof Error ? e.message : 'IMAP xatosi'
  const rt =
    e &&
    typeof e === 'object' &&
    'responseText' in e &&
    typeof (e as { responseText?: unknown }).responseText === 'string'
      ? String((e as { responseText: string }).responseText).trim()
      : ''
  if (rt && !message.includes(rt)) message = `${message} (${rt})`
  return message
}

/** Gmail: uchinchi tomon IMAP uchun App Password */
const GMAIL_NEEDS_APP_PASSWORD =
  /Application-specific password|app password required|185833/i

export function toUserFacingImapError(e: unknown): string {
  const raw = rawImapErrorText(e)

  if (GMAIL_NEEDS_APP_PASSWORD.test(raw)) {
    return [
      'Gmail: brauzerdagi oddiy parol bilan IMAP ishlamaydi.',
      'Google hisobingizda 2 bosqichli tasdiqni yoqing va «Ilova paroli» (App Password, 16 belgi) yarating — botga shuni yuboring.',
      'Yordam: https://support.google.com/accounts/answer/185833',
    ].join(' ')
  }

  return raw
}
