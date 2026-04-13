import { KeyRound, Loader2, Shield, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAppLocale } from '@/context/AppLocale'
import {
  fetchAdminSummaryApi,
  type AdminSummaryResponse,
} from '@/lib/api'

export function AdminPage() {
  const { accessKey } = useParams()
  const { t } = useAppLocale()
  const [data, setData] = useState<AdminSummaryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!accessKey) {
      setError('Admin link noto‘g‘ri.')
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchAdminSummaryApi(accessKey)
      .then((summary) => {
        if (!cancelled) setData(summary)
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [accessKey])

  return (
    <div className="space-y-8">
      <PageHeader title={t.admin.title} description={t.admin.description} />

      {loading && (
        <Card className="!p-6">
          <div className="flex items-center gap-3 text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin" />
            Yuklanmoqda...
          </div>
        </Card>
      )}

      {error && !loading && (
        <Card className="border-red-200 bg-red-50/90 !p-6">
          <p className="text-sm text-red-700">{error}</p>
        </Card>
      )}

      {data && !loading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              { label: 'Users', value: data.usersTotal, icon: Users },
              { label: 'Applications', value: data.applicationsTotal, icon: KeyRound },
              { label: 'AI', value: data.aiConfigured ? 'ON' : 'OFF', icon: Shield },
              { label: 'Backend time', value: new Date(data.backendTime).toLocaleString(), icon: KeyRound },
            ].map((item) => (
              <Card key={item.label} className="!p-5">
                <div className="flex items-center justify-between">
                  <item.icon className="h-5 w-5 text-blue-600" />
                  <span className="text-xs text-slate-500">{item.label}</span>
                </div>
                <p className="mt-4 text-2xl font-bold text-slate-900">{String(item.value)}</p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <h2 className="text-lg font-semibold text-slate-900">So‘nggi foydalanuvchilar</h2>
              <div className="mt-4 space-y-3">
                {data.latestUsers.map((user) => (
                  <div
                    key={user.id}
                    className="rounded-2xl border border-white/80 bg-white/70 px-4 py-3"
                  >
                    <p className="text-sm font-medium text-slate-900">{user.login}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Telegram: {user.telegram_id} | Referral: {user.referrals_count}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{user.created_at}</p>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="text-lg font-semibold text-slate-900">So‘nggi arizalar</h2>
              <div className="mt-4 space-y-3">
                {data.latestApplications.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/80 bg-white/70 px-4 py-3"
                  >
                    <p className="text-sm font-medium text-slate-900">{item.job_title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.company} | {item.site} | {item.status}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{item.applied_at}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="!p-5">
            <p className="text-sm text-slate-600">
              AI provider: <span className="font-medium text-slate-900">{data.aiProvider || '-'}</span>
            </p>
            <p className="mt-2 text-sm text-slate-600">
              AI model: <span className="font-medium text-slate-900">{data.aiModel || '-'}</span>
            </p>
          </Card>
        </>
      )}
    </div>
  )
}
