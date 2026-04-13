import type { ButtonHTMLAttributes, ReactNode } from 'react'

const variants = {
  primary:
    'bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400 text-white font-semibold shadow-[0_20px_36px_-22px_rgba(37,99,235,0.8)] hover:brightness-105 active:scale-[0.985]',
  secondary:
    'border border-white/70 bg-white/60 text-slate-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] hover:bg-white/80 active:scale-[0.985]',
  ghost: 'text-slate-500 hover:text-slate-900 hover:bg-white/60',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={[
        'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm transition-all disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
