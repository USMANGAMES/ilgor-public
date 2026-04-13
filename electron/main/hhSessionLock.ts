/**
 * Bitta hh.ru Playwright sahifasida qidiruv va topshirish ketma-ket ishlasin —
 * parallel chaqiriqlar bir-birini bloklab «Qidirilmoqda» da qolmasin.
 */
let chain: Promise<unknown> = Promise.resolve()

export function withHhSessionLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn)
  chain = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}
