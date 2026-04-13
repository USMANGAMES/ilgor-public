import { KeyRound, Palette } from 'lucide-react'
import { useState } from 'react'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { getApiBase } from '@/lib/api'

export function SettingsPage() {
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Sozlamalar"
        description="HeadHunter akkauntingiz 'Saytlar' bo'limida: avval hh.ru da ro'yxatdan o'ting, keyin shu yerdagi login va parol bilan tekshirasiz. Pochta dasturda so'ralmaydi."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="!p-5">
          <div className="flex items-center gap-2 text-slate-900">
            <KeyRound className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold">Xavfsizlik</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Job Hunter Global desktop kirish JWT tokeni lokal xotirada saqlanadi. hh.ru parolini
            dastur faqat tekshirish uchun yuboradi va saqlamaydi.
          </p>
        </Card>

        <Card className="!p-5">
          <div className="flex items-center gap-2 text-slate-900">
            <Palette className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold">Ko'rinish</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-500">
            Apple-glass uslubidagi yorug' desktop interfeys oq fon, ko'k aksentlar
            va yumshoq shisha panellar bilan ishlaydi.
          </p>
        </Card>
      </div>

      <Card className="!overflow-hidden !p-0">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-slate-700 hover:bg-blue-50/70"
        >
          Texnik ma'lumotlar (faqat mutaxassislar)
          <span className="text-slate-400">{open ? '-' : '+'}</span>
        </button>
        {open && (
          <div className="border-t border-slate-200 px-5 py-4 text-sm text-slate-600">
            <p>
              Tarmoq xizmati manzili:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-blue-700">
                {getApiBase()}
              </code>
            </p>
            <p className="mt-2">
              AI kalitlari va server sozlamalari loyiha{' '}
              <code className="font-mono text-xs text-slate-500">.env</code> faylida.
            </p>
            <p className="mt-2 text-xs text-slate-600">
              hh.ru tekshiruvi uchun Playwright Chromium:{' '}
              <code className="rounded bg-slate-100 px-1 font-mono text-[10px] text-slate-700">
                npx playwright install chromium
              </code>
            </p>
          </div>
        )}
      </Card>
    </div>
  )
}
