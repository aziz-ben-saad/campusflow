const TONES = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  sky: 'bg-brand-50 text-brand-700 border-brand-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  indigo: 'bg-brand-50 text-brand-700 border-brand-200',
  fuchsia: 'bg-brand-100 text-brand-800 border-brand-300',
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
}

export default function Badge({ tone = 'slate', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold tracking-tight ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
