import { BarChart3, Briefcase, Clock, Loader2, TrendingUp } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { fetchApplicationsApi, type ApplicationDto } from '@/lib/api'

export function DashboardPage() {
  const [items, setItems] = useState<ApplicationDto[]>([])
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    setErr(null)
    setLoading(true)
    try {
      const list = await fetchApplicationsApi()
      setItems(list)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Xato')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const submitted = items.filter((i) => i.status === 'submitted' || i.status === 'connected').length
  const pending = items.filter((i) => i.status === 'pending').length
  const total = items.length

  const metrics = [
    { label: 'Topshirilgan', value: String(total), hint: 'jami', icon: Briefcase },
    { label: 'Kutilmoqda', value: String(pending), hint: 'holat', icon: Clock },
    {
      label: 'Tasdiqlangan',
      value: String(submitted),
      hint: 'yozuv',
      icon: TrendingUp,
    },
    { label: 'Oxirgi 30', value: String(Math.min(items.length, 30)), hint: 'telegram', icon: BarChart3 },
  ]

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Serverda saqlangan topshirishlar. Telegram botdagi /topshirishlar ham shu ma’lumotni ko‘radi."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label} className="!p-5">
            <div className="flex items-center justify-between">
              <m.icon className="h-5 w-5 text-blue-600" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {m.hint}
              </span>
            </div>
            <p className="mt-4 text-3xl font-bold tabular-nums text-slate-900">
              {loading ? '…' : m.value}
            </p>
            <p className="mt-1 text-sm text-slate-500">{m.label}</p>
          </Card>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Arizalar jadvali</h2>
          <button
            type="button"
            onClick={() => void load()}
            className="text-xs font-medium text-blue-600 hover:underline"
          >
            Yangilash
          </button>
        </div>
        {loading && (
          <div className="mt-8 flex justify-center py-12 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
        {err && !loading && (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {err}
          </p>
        )}
        {!loading && !err && items.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">
            Hozircha yozuv yo‘q. «Saytlar» yoki «Topshirish» dan topshirish qayd etilganda shu yerda
            paydo bo‘ladi.
          </p>
        )}
        {!loading && items.length > 0 && (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="pb-3 pr-4">Sayt</th>
                  <th className="pb-3 pr-4">Lavozim / eslatma</th>
                  <th className="pb-3 pr-4">Kompaniya</th>
                  <th className="pb-3 pr-4">Holat</th>
                  <th className="pb-3">Vaqt</th>
                </tr>
              </thead>
              <tbody className="text-slate-700">
                {items.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-3 pr-4 font-medium text-slate-900">{row.site}</td>
                    <td className="py-3 pr-4">{row.jobTitle}</td>
                    <td className="py-3 pr-4 text-slate-500">{row.company}</td>
                    <td className="py-3 pr-4">
                      <span className="rounded-lg bg-white/[0.06] px-2 py-0.5 text-xs">
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-slate-500 tabular-nums">
                      {row.appliedAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
