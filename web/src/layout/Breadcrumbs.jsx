import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'

/**
 * Ordered most-specific first. Each entry maps a path template to a label
 * and optional parent path used to build the trail.
 */
const ROUTES = [
  { match: /^\/$/, label: 'Accueil' },

  // Academic structure
  { match: /^\/departments$/, label: 'Départements', parent: '/' },
  { match: /^\/specialties$/, label: 'Spécialités', parent: '/' },
  { match: /^\/academic-years$/, label: 'Années académiques', parent: '/' },
  { match: /^\/academic-calendar$/, label: 'Calendrier académique', parent: '/' },
  { match: /^\/levels$/, label: 'Niveaux', parent: '/' },
  { match: /^\/subjects$/, label: 'Matières', parent: '/' },
  { match: /^\/class-groups$/, label: 'Groupes', parent: '/' },
  { match: /^\/class-groups\/distribute$/, label: 'Distribution', parent: '/class-groups' },

  // People
  { match: /^\/students$/, label: 'Étudiants', parent: '/' },
  { match: /^\/teachers$/, label: 'Enseignants', parent: '/' },
  { match: /^\/enrollments$/, label: 'Inscriptions', parent: '/' },

  // Sessions / attendance
  { match: /^\/course-sessions$/, label: 'Séances', parent: '/' },
  { match: /^\/course-materials$/, label: 'Supports de cours', parent: '/' },
  { match: /^\/course-materials\/\d+$/, label: 'Détail du dossier', parent: '/course-materials' },
  { match: /^\/agent\/dashboard$/, label: 'Espace scolarité', parent: '/' },
  { match: /^\/assignments$/, label: 'Devoirs et notes', parent: '/' },
  { match: /^\/assignments\/\d+$/, label: 'Saisie des notes', parent: '/assignments' },
  { match: /^\/me\/grades$/, label: 'Mes notes', parent: '/' },
  { match: /^\/me\/sessions$/, label: 'Mes séances', parent: '/' },
  { match: /^\/me\/sessions\/\d+\/attendance$/, label: 'Pointage', parent: '/me/sessions' },

  // Self-service (student)
  { match: /^\/me\/dossier$/, label: 'Mon dossier', parent: '/' },
  { match: /^\/me\/absences$/, label: 'Mes absences', parent: '/' },
  { match: /^\/me\/events$/, label: 'Mes événements', parent: '/' },
  { match: /^\/me\/profile$/, label: 'Mon profil', parent: '/' },
  { match: /^\/me\/notifications$/, label: 'Mes notifications', parent: '/' },

  // Editorial
  { match: /^\/news$/, label: 'Actualités', parent: '/' },
  { match: /^\/events$/, label: 'Événements', parent: '/' },

  // Staff tools
  { match: /^\/justifications$/, label: 'Justifications', parent: '/' },
  { match: /^\/stats\/absences$/, label: 'Stats absences', parent: '/' },
]

function findRoute(pathname) {
  return ROUTES.find((r) => r.match.test(pathname))
}

function buildTrail(pathname) {
  const trail = []
  let current = findRoute(pathname)
  let cursor = pathname
  while (current) {
    trail.unshift({ path: cursor, label: current.label })
    if (!current.parent) break
    cursor = current.parent
    current = findRoute(cursor)
  }
  return trail
}

export default function Breadcrumbs() {
  const { pathname } = useLocation()
  const trail = buildTrail(pathname)

  if (trail.length === 0) {
    return <h1 className="text-lg font-semibold tracking-tight text-slate-800 truncate">CampusFlow</h1>
  }

  // Single-crumb pages (e.g. Accueil) just render as a title.
  if (trail.length === 1) {
    return (
      <h1 className="text-lg font-semibold tracking-tight text-slate-800 truncate">
        {trail[0].label}
      </h1>
    )
  }

  return (
    <nav aria-label="Fil d'Ariane" className="flex items-center min-w-0">
      <ol className="flex items-center gap-1.5 text-sm min-w-0">
        {trail.map((crumb, i) => {
          const isLast = i === trail.length - 1
          const isFirst = i === 0
          return (
            <li key={crumb.path} className="flex items-center gap-1.5 min-w-0">
              {i > 0 && (
                <ChevronRight size={14} className="text-slate-400 shrink-0" aria-hidden="true" />
              )}
              {isLast ? (
                <span className="font-semibold text-slate-800 truncate" aria-current="page">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  to={crumb.path}
                  className="text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1 shrink-0"
                >
                  {isFirst && <Home size={13} aria-hidden="true" />}
                  <span className="hidden sm:inline">{crumb.label}</span>
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
