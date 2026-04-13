import Store from 'electron-store'

type AuthPayload = {
  token: string
  login?: string
}

/** conf metodlari ba’zi TS konfiguratsiyalarda ElectronStore dan ko‘rinmaydi */
type PlainStore = {
  get(key: string): unknown
  set(key: string, value: unknown): void
  delete(key: string): void
}

const store = new Store({ name: 'jobbot-auth' }) as unknown as PlainStore

export function getAuthToken(): string | null {
  const t = store.get('token')
  return typeof t === 'string' && t.trim() ? t.trim() : null
}

export function getAuthLogin(): string | null {
  const l = store.get('login')
  return typeof l === 'string' && l.trim() ? l.trim() : null
}

export function setAuth(payload: AuthPayload): void {
  store.set('token', payload.token)
  if (payload.login) store.set('login', payload.login)
}

export function clearAuth(): void {
  store.delete('token')
  store.delete('login')
}
