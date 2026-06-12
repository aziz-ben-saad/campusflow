export default function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-5 mb-6 relative">
      <div className="min-w-0">
        <h2 className="text-2xl md:text-3xl font-display font-bold tracking-tight text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-slate-200 via-slate-200/40 to-transparent" />
    </div>
  )
}
