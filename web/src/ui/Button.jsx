import { Loader2 } from 'lucide-react'

const VARIANTS = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 hover:shadow-md hover:shadow-brand-700/20 disabled:bg-brand-300',
  secondary: 'bg-white text-ink-800 border border-slate-300 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50',
  ghost: 'bg-transparent text-ink-800 hover:bg-brand-50 disabled:opacity-50',
  danger: 'bg-red-600 text-white hover:bg-red-700 hover:shadow-md hover:shadow-red-700/25 disabled:bg-red-300',
  accent: 'bg-brand-500 text-white hover:bg-brand-600 hover:shadow-md hover:shadow-brand-600/25 disabled:bg-brand-200',
  success: 'bg-emerald-600 text-white hover:bg-emerald-700 hover:shadow-md hover:shadow-emerald-700/25 disabled:bg-emerald-300',
}

const SIZES = {
  xs: 'px-2 py-1 text-xs',
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-200 disabled:cursor-not-allowed active:scale-[0.98]',
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {loading ? (
        <Loader2 size={size === 'xs' ? 12 : 14} className="animate-spin" />
      ) : Icon ? (
        <Icon size={size === 'xs' ? 12 : 14} strokeWidth={2} />
      ) : null}
      {children}
    </button>
  )
}
