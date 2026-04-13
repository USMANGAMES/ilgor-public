import type { ReactNode } from 'react'

export function Card({
  children,
  className = '',
  glow = false,
}: {
  children: ReactNode
  className?: string
  glow?: boolean
}) {
  return (
    <div
      className={[
        'jb-glass relative overflow-hidden rounded-[28px] border border-white/70 p-6 shadow-card',
        glow ? 'shadow-glow' : '',
        className,
      ].join(' ')}
    >
      <div className="pointer-events-none absolute inset-0 jb-noise opacity-30" />
      <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-90" />
      <div className="relative z-10">{children}</div>
    </div>
  )
}
