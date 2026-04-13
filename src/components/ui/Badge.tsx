import type { ReactNode } from 'react'

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'success' | 'warn' | 'neutral' | 'accent'
}) {
  const tones = {
    success: 'border-emerald-300/70 bg-emerald-50/80 text-emerald-700',
    warn: 'border-amber-300/70 bg-amber-50/90 text-amber-700',
    neutral: 'border-white/70 bg-white/65 text-slate-600',
    accent: 'border-blue-300/70 bg-blue-50/90 text-blue-700',
  }
  return (
    <span
      className={[
        'inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]',
        tones[tone],
      ].join(' ')}
    >
      {children}
    </span>
  )
}
