import type { CDPSession, Page } from 'playwright'

type PageLockState = {
  session: CDPSession | null
  locked: boolean
  unlockDepth: number
}

const lockStates = new WeakMap<Page, PageLockState>()

async function getLockState(page: Page): Promise<PageLockState> {
  const existing = lockStates.get(page)
  if (existing) return existing

  const session = await page.context().newCDPSession(page).catch(() => null)
  const created: PageLockState = {
    session,
    locked: false,
    unlockDepth: 0,
  }
  lockStates.set(page, created)
  return created
}

async function setIgnored(page: Page, ignore: boolean): Promise<void> {
  const state = await getLockState(page)
  if (!state.session) return
  await state.session.send('Input.setIgnoreInputEvents', { ignore }).catch(() => {})
}

/** AI ishlayotganda foydalanuvchi inputini (mouse/keyboard/wheel) bloklaydi. */
export async function lockHhUserInput(page: Page): Promise<void> {
  const state = await getLockState(page)
  state.locked = true
  if (state.unlockDepth === 0) {
    await setIgnored(page, true)
  }
}

/** Blokni to'liq yechadi (jarayon tugagach chaqiriladi). */
export async function unlockHhUserInput(page: Page): Promise<void> {
  const state = await getLockState(page)
  state.locked = false
  state.unlockDepth = 0
  await setIgnored(page, false)
}

/**
 * Agent amali bajarilayotgan juda qisqa vaqtga input lock'ni yechadi,
 * so'ng darhol qayta yoqadi.
 */
export async function withHhUserInputUnlocked<T>(
  page: Page,
  fn: () => Promise<T>,
): Promise<T> {
  const state = await getLockState(page)
  const shouldRelock = state.locked

  state.unlockDepth += 1
  if (shouldRelock && state.unlockDepth === 1) {
    await setIgnored(page, false)
  }

  try {
    return await fn()
  } finally {
    state.unlockDepth = Math.max(0, state.unlockDepth - 1)
    if (shouldRelock && state.locked && state.unlockDepth === 0) {
      await setIgnored(page, true)
    }
  }
}
