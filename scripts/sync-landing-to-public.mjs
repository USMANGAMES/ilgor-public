/**
 * Landing fayllarini server/static papkasiga nusxalaydi (API bilan birga xizmat qiladi).
 * Ishlatish: node scripts/sync-landing-to-public.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const landingDir = path.join(root, 'landing')
const publicDir = path.join(root, 'server', 'public')

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) {
    console.error('[sync-landing] landing/ topilmadi:', src)
    process.exit(1)
  }
  fs.mkdirSync(dest, { recursive: true })
  for (const name of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, name.name)
    const to = path.join(dest, name.name)
    if (name.isDirectory()) {
      copyRecursive(from, to)
    } else {
      fs.copyFileSync(from, to)
    }
  }
}

copyRecursive(landingDir, publicDir)
console.log('[sync-landing] OK:', landingDir, '→', publicDir)
