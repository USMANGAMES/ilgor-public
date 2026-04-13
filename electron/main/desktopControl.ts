import { execFile } from 'node:child_process'

type DesktopBounds = {
  left: number
  top: number
  width: number
  height: number
}

export type DesktopScreenshot = DesktopBounds & {
  imageBase64: string
}

function encodePowerShell(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}

function runPowerShell(script: string, timeoutMs = 20_000): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-STA',
        '-ExecutionPolicy',
        'Bypass',
        '-EncodedCommand',
        encodePowerShell(script),
      ],
      {
        windowsHide: true,
        maxBuffer: 32 * 1024 * 1024,
        timeout: timeoutMs,
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(
            new Error(
              stderr?.trim() || stdout?.trim() || error.message || 'PowerShell xatosi',
            ),
          )
          return
        }
        resolve(stdout.trim())
      },
    )
  })
}

function desktopBoundsScript(): string {
  return `
Add-Type -AssemblyName System.Windows.Forms
$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
@{
  left = $bounds.Left
  top = $bounds.Top
  width = $bounds.Width
  height = $bounds.Height
} | ConvertTo-Json -Compress
`.trim()
}

function nativeInputPreamble(): string {
  return `
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class NativeInput {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, UIntPtr dwExtraInfo);
}
"@
`.trim()
}

async function getDesktopBounds(): Promise<DesktopBounds> {
  const raw = await runPowerShell(desktopBoundsScript())
  return JSON.parse(raw) as DesktopBounds
}

export async function captureDesktopScreenshot(): Promise<DesktopScreenshot> {
  const raw = await runPowerShell(
    `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$bounds = [System.Windows.Forms.SystemInformation]::VirtualScreen
$bmp = New-Object System.Drawing.Bitmap $bounds.Width, $bounds.Height
$graphics = [System.Drawing.Graphics]::FromImage($bmp)
$graphics.CopyFromScreen($bounds.Left, $bounds.Top, 0, 0, $bmp.Size)
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$bytes = $ms.ToArray()
$graphics.Dispose()
$bmp.Dispose()
$ms.Dispose()
@{
  imageBase64 = [Convert]::ToBase64String($bytes)
  left = $bounds.Left
  top = $bounds.Top
  width = $bounds.Width
  height = $bounds.Height
} | ConvertTo-Json -Compress
`.trim(),
    30_000,
  )
  return JSON.parse(raw) as DesktopScreenshot
}

export async function desktopClickNormalized(
  nx: number,
  ny: number,
  doubleClick = false,
): Promise<void> {
  const bounds = await getDesktopBounds()
  const x = Math.round(bounds.left + bounds.width * Math.min(1, Math.max(0, nx)))
  const y = Math.round(bounds.top + bounds.height * Math.min(1, Math.max(0, ny)))

  await runPowerShell(
    `
${nativeInputPreamble()}
[NativeInput]::SetCursorPos(${x}, ${y}) | Out-Null
Start-Sleep -Milliseconds 60
[NativeInput]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
[NativeInput]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
${doubleClick ? `
Start-Sleep -Milliseconds 80
[NativeInput]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
[NativeInput]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
` : ''}
`.trim(),
  )
}

export async function desktopScroll(amount: number): Promise<void> {
  const wheel = Math.max(-4000, Math.min(4000, Math.round(amount)))
  await runPowerShell(
    `
${nativeInputPreamble()}
[NativeInput]::mouse_event(0x0800, 0, 0, ${wheel}, [UIntPtr]::Zero)
`.trim(),
  )
}

function keyToSendKeys(key: string): string {
  const map: Record<string, string> = {
    Enter: '{ENTER}',
    Tab: '{TAB}',
    Escape: '{ESC}',
    Backspace: '{BACKSPACE}',
    ArrowUp: '{UP}',
    ArrowDown: '{DOWN}',
    ArrowLeft: '{LEFT}',
    ArrowRight: '{RIGHT}',
  }
  return map[key] || ''
}

export async function desktopPressKey(key: string): Promise<void> {
  const sendKeys = keyToSendKeys(key)
  if (!sendKeys) {
    throw new Error(`Tayyorlanmagan tugma: ${key}`)
  }
  await runPowerShell(
    `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('${sendKeys}')
`.trim(),
  )
}

function hotkeyToSendKeys(hotkey: string): string {
  const map: Record<string, string> = {
    'Ctrl+L': '^l',
    'Ctrl+A': '^a',
    'Ctrl+C': '^c',
    'Ctrl+V': '^v',
    'Ctrl+T': '^t',
    'Alt+Tab': '%{TAB}',
  }
  return map[hotkey] || ''
}

export async function desktopSendHotkey(hotkey: string): Promise<void> {
  const sendKeys = hotkeyToSendKeys(hotkey)
  if (!sendKeys) {
    throw new Error(`Tayyorlanmagan shortcut: ${hotkey}`)
  }
  await runPowerShell(
    `
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.SendKeys]::SendWait('${sendKeys}')
`.trim(),
  )
}

export async function desktopTypeText(text: string): Promise<void> {
  const encoded = Buffer.from(text, 'utf8').toString('base64')
  await runPowerShell(
    `
Add-Type -AssemblyName System.Windows.Forms
$text = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}'))
Set-Clipboard -Value $text
Start-Sleep -Milliseconds 80
[System.Windows.Forms.SendKeys]::SendWait('^v')
`.trim(),
    30_000,
  )
}
