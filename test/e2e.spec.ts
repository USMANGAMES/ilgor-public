import path from 'node:path'
import {
  type ElectronApplication,
  type JSHandle,
  type Page,
  _electron as electron,
} from 'playwright'
import type { BrowserWindow } from 'electron'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const root = path.join(__dirname, '..')
let electronApp: ElectronApplication
let page: Page

if (process.platform === 'linux') {
  test(() => expect(true).true)
} else {
  beforeAll(async () => {
    electronApp = await electron.launch({
      args: ['.', '--no-sandbox'],
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        JOBBOT_TEST_MODE: '1',
      },
    })
    page = await electronApp.firstWindow()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1200)
    await page.evaluate(async () => {
      await window.jobbot.clearAuth()
    })
    await page.reload()
    await page.waitForLoadState('domcontentloaded')
    await page.waitForTimeout(1200)

    const mainWin: JSHandle<BrowserWindow> = await electronApp.browserWindow(page)
    await mainWin.evaluate(async (win) => {
      win.webContents.executeJavaScript(
        'console.log("Execute JavaScript with e2e testing.")',
      )
    })
  })

  afterAll(async () => {
    if (page) {
      await page.screenshot({ path: 'test/screenshots/e2e.png' })
      await page.close()
    }
    if (electronApp) {
      await electronApp.close()
    }
  })

  describe('[jobbot] e2e tests', async () => {
    test('startup', async () => {
      const title = await page.title()
      expect(title).eq('Job Hunter')
    })

    test('should render desktop-first login screen when auth is missing', async () => {
      await page.waitForSelector('text=Tizimga kirish')
      const heading = await page.locator('h1').textContent()
      expect(heading).eq('Tizimga kirish')

      const helperText = await page.locator('text=Telegram botga').count()
      expect(helperText).toBeGreaterThan(0)
    })

    test('should expose preload api and keep submit disabled', async () => {
      const hasApi = await page.evaluate(() => {
        return {
          version: typeof window.jobbot?.getVersion === 'function',
          telegram: typeof window.jobbot?.getTelegramBotLink === 'function',
        }
      })
      expect(hasApi).toEqual({ version: true, telegram: true })

      const submit = page.getByRole('button', { name: 'Kirish' })
      const disabled = await submit.isDisabled()
      expect(disabled).eq(true)
    })
  })
}
