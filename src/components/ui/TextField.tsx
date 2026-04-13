import type { InputHTMLAttributes, TextareaHTMLAttributes } from 'react'

const fieldClass =
  'mt-1.5 w-full rounded-2xl border border-white/80 bg-white/70 px-4 py-3 text-sm text-slate-800 outline-none shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] ring-blue-500/20 placeholder:text-slate-400 focus:border-blue-300 focus:ring-4'

export function TextField({
  label,
  hint,
  id,
  className = '',
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
}) {
  return (
    <label className={`block ${className}`} htmlFor={id}>
      <span className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
      <input id={id} className={fieldClass} {...props} />
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </label>
  )
}

export function TextAreaField({
  label,
  hint,
  id,
  className = '',
  rows = 4,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: string
}) {
  return (
    <label className={`block ${className}`} htmlFor={id}>
      <span className="text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
      <textarea id={id} rows={rows} className={`${fieldClass} resize-y`} {...props} />
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </label>
  )
}
