import { Loader2 } from 'lucide-react'

export function LoadingBlock({ label = 'Chargement…' }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-500 gap-2">
      <Loader2 size={16} className="animate-spin" />
      {label}
    </div>
  )
}

export function ErrorBlock({ message = 'Erreur de chargement.' }) {
  return (
    <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-700" role="alert">
      {message}
    </div>
  )
}
