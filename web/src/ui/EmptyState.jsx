import { Inbox } from 'lucide-react'

export default function EmptyState({ icon: Icon = Inbox, title = 'Aucun élément', description, action }) {
  return (
    <div className="text-center py-14 px-6 bg-white/60 backdrop-blur-sm border border-dashed border-slate-200/80 rounded-2xl">
      <span className="inline-grid place-items-center w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200/70 text-slate-400 mb-4 shadow-sm">
        <Icon size={22} strokeWidth={1.5} />
      </span>
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      {description && (
        <p className="text-sm text-slate-500 mt-1.5 max-w-sm mx-auto leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
