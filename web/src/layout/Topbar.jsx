import { useLocation, Link } from 'react-router-dom'
import { LogOut, User as UserIcon, Menu } from 'lucide-react'
import { useAuth } from '../features/auth/AuthProvider'
import NotificationBell from '../features/notifications/NotificationBell'

const ROUTE_TITLES = {
  '/': 'Tableau de bord',
  '/me/dossier': 'Mon dossier',
  '/departments': 'Départements',
  '/specialties': 'Spécialités',
  '/academic-years': 'Années académiques',
  '/levels': 'Niveaux',
  '/subjects': 'Matières',
  '/class-groups': 'Groupes',
  '/class-groups/distribute': 'Distribution des groupes',
  '/students': 'Étudiants',
  '/course-sessions': 'Séances',
  '/me/profile': 'Mon profil',
}

export default function Topbar({ onMenuClick }) {
  const location = useLocation()
  const { user, logout, isLoggingOut } = useAuth()

  const title = ROUTE_TITLES[location.pathname] ?? 'CampusFlow'
  const initial = (user?.name ?? '?').charAt(0).toUpperCase()

  return (
    <header className="sticky top-0 z-20 h-14 shrink-0 border-b border-slate-200/60 glass flex items-center justify-between px-4 md:px-6 gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100/80 text-slate-600 transition-colors"
          aria-label="Ouvrir le menu"
        >
          <Menu size={18} />
        </button>
        <h1 className="text-lg font-semibold tracking-tight text-slate-800 truncate">{title}</h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <NotificationBell />
        <Link
          to="/me/profile"
          className="hidden sm:flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-white/70 border border-slate-200/80 hover:bg-white hover:border-slate-300 hover:shadow-sm transition-all"
          title="Mon profil"
        >
          <span className="w-7 h-7 rounded-full bg-brand-600 text-white text-xs font-semibold grid place-items-center ring-2 ring-white shadow-sm">
            {initial}
          </span>
          <div className="leading-tight">
            <div className="text-sm font-medium text-slate-800">{user?.name}</div>
            <div className="text-[11px] text-slate-500">{user?.email}</div>
          </div>
        </Link>
        <Link
          to="/me/profile"
          className="sm:hidden grid place-items-center w-8 h-8 rounded-full bg-brand-600 text-white shadow-sm hover:shadow-md hover:bg-brand-700 transition-all"
          title="Mon profil"
        >
          <UserIcon size={16} />
        </Link>
        <button
          type="button"
          onClick={() => logout()}
          disabled={isLoggingOut}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-slate-200/80 bg-white/60 rounded-lg hover:bg-white hover:border-slate-300 hover:shadow-sm disabled:opacity-50 transition-all"
          title="Se déconnecter"
        >
          <LogOut size={15} />
          <span className="hidden sm:inline">{isLoggingOut ? 'Déconnexion…' : 'Déconnexion'}</span>
        </button>
      </div>
    </header>
  )
}
