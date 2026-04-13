import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'

export function RequireAuth() {
  const [phase, setPhase] = useState<'load' | 'ok' | 'no'>('load')

  useEffect(() => {
    let c = false
    void window.jobbot.getAuthToken().then((t) => {
      if (c) return
      setPhase(t?.trim() ? 'ok' : 'no')
    })
    return () => {
      c = true
    }
  }, [])

  if (phase === 'load') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-jb-bg text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500/80" />
      </div>
    )
  }

  if (phase === 'no') {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
