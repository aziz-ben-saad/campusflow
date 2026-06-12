import { useTranslation } from 'react-i18next'
import { Languages } from 'lucide-react'

const LANGS = [
  { code: 'fr', label: 'FR' },
  { code: 'ar', label: 'AR' },
]

export default function LanguageSwitcher({ className = '' }) {
  const { i18n } = useTranslation()
  const current = i18n.language?.split('-')[0] ?? 'fr'

  function change(code) {
    i18n.changeLanguage(code)
    document.documentElement.lang = code
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr'
  }

  return (
    <div className={`inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5 ${className}`}>
      <Languages size={14} className="text-slate-400 ml-1.5" aria-hidden="true" />
      {LANGS.map(({ code, label }) => (
        <button
          key={code}
          type="button"
          onClick={() => change(code)}
          className={[
            'px-2 py-1 text-xs font-medium rounded transition-colors',
            current === code ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100',
          ].join(' ')}
          aria-pressed={current === code}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
