import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  GraduationCap,
  CalendarDays,
  Layers,
  BookOpen,
  Users2,
  UserSquare2,
  CalendarClock,
  Sparkles,
  IdCard,
  Settings as SettingsIcon,
  ScrollText,
  CalendarX,
  BarChart3,
  Newspaper,
  Bell,
  User as UserIcon,
  FileCheck2,
  Calendar,
  FileText,
  ClipboardList,
  Inbox,
  Trophy,
  Trash2,
  X,
} from 'lucide-react'
import { useAuth } from '../features/auth/AuthProvider'

const ICONS = {
  dashboard: LayoutDashboard,
  departments: Building2,
  specialties: GraduationCap,
  'academic-years': CalendarDays,
  levels: Layers,
  subjects: BookOpen,
  'class-groups': Users2,
  students: UserSquare2,
  enrollments: ScrollText,
  'course-sessions': CalendarClock,
  distribute: Sparkles,
  dossier: IdCard,
  settings: SettingsIcon,
  schedule: Calendar,
  absences: CalendarX,
  stats: BarChart3,
  events: CalendarDays,
  news: Newspaper,
  notifications: Bell,
  profile: UserIcon,
  justifications: FileCheck2,
  'course-materials': FileText,
  assignments: ClipboardList,
  'agent-dashboard': Inbox,
  'my-grades': Trophy,
  trash: Trash2,
  certificates: FileCheck2,
  'academic-calendar': CalendarDays,
}

/**
 * Items grouped by section. Each item declares the roles it's visible to.
 * Sections are filtered out automatically when no item matches the user's roles.
 *
 * Design intent — students should only see their own surfaces (/me/*) and the
 * editorial feed (news, events). Admin/agent see scolarité tools + the
 * structure config. Teachers see their teaching surface only.
 */
const SECTIONS = [
  {
    label: null, // top, no label
    items: [
      { to: '/', label: 'Tableau de bord', icon: 'dashboard', roles: ['admin', 'agent', 'teacher', 'student'], end: true },
    ],
  },
  {
    label: 'Mon espace',
    items: [
      { to: '/me/dossier', label: 'Mon dossier', icon: 'dossier', roles: ['student'] },
      { to: '/me/schedule', label: 'Mon emploi du temps', icon: 'schedule', roles: ['student'] },
      { to: '/me/absences', label: 'Mes absences', icon: 'absences', roles: ['student'] },
      { to: '/me/stats', label: 'Mes statistiques', icon: 'stats', roles: ['student'] },
      { to: '/me/events', label: 'Mes événements', icon: 'events', roles: ['student'] },
      { to: '/me/grades', label: 'Mes notes', icon: 'my-grades', roles: ['student'] },
      { to: '/me/bulletin', label: 'Mon bulletin', icon: 'dossier', roles: ['student'] },
      { to: '/me/certificates', label: 'Mes certificats', icon: 'certificates', roles: ['student'] },
      { to: '/me/teacher-dossier', label: 'Mon dossier', icon: 'dossier', roles: ['teacher'] },
      { to: '/me/sessions', label: 'Mes séances', icon: 'course-sessions', roles: ['teacher'] },
      { to: '/me/teacher-students', label: 'Mes étudiants', icon: 'students', roles: ['teacher'] },
    ],
  },
  {
    label: 'Vie étudiante',
    items: [
      { to: '/news', label: 'Actualités', icon: 'news', roles: ['admin', 'agent', 'teacher', 'student'] },
      { to: '/events', label: 'Événements', icon: 'events', roles: ['admin', 'agent', 'teacher', 'student'] },
    ],
  },
  {
    label: 'Scolarité',
    items: [
      { to: '/agent/dashboard', label: 'Espace scolarité', icon: 'agent-dashboard', roles: ['admin', 'agent'] },
      { to: '/students', label: 'Étudiants', icon: 'students', roles: ['admin', 'agent'] },
      { to: '/enrollments', label: 'Inscriptions', icon: 'enrollments', roles: ['admin', 'agent'] },
      { to: '/justifications', label: 'Justifications', icon: 'justifications', roles: ['admin', 'agent'] },
      { to: '/certificate-requests', label: 'Demandes de certificats', icon: 'certificates', roles: ['admin', 'agent'] },
      { to: '/academic-calendar', label: 'Calendrier académique', icon: 'academic-calendar', roles: ['admin', 'agent'] },
      { to: '/stats/absences', label: 'Stats absences', icon: 'stats', roles: ['admin', 'agent'] },
    ],
  },
  {
    label: 'Planning',
    items: [
      { to: '/course-sessions', label: 'Séances', icon: 'course-sessions', roles: ['admin', 'agent', 'teacher'] },
      { to: '/course-materials', label: 'Supports de cours', icon: 'course-materials', roles: ['admin', 'agent', 'teacher', 'student'] },
      { to: '/assignments', label: 'Devoirs et notes', icon: 'assignments', roles: ['admin', 'agent', 'teacher'] },
      { to: '/class-groups', label: 'Classes', icon: 'class-groups', roles: ['admin', 'agent', 'teacher'], end: true },
      { to: '/class-groups/distribute', label: 'Distribution', icon: 'distribute', roles: ['admin'] },
    ],
  },
  {
    label: 'Structure',
    items: [
      { to: '/subjects', label: 'Matières', icon: 'subjects', roles: ['admin', 'agent', 'teacher'] },
      { to: '/departments', label: 'Départements', icon: 'departments', roles: ['admin', 'agent'] },
      { to: '/specialties', label: 'Spécialités', icon: 'specialties', roles: ['admin', 'agent'] },
      { to: '/academic-years', label: 'Années', icon: 'academic-years', roles: ['admin', 'agent'] },
      { to: '/levels', label: 'Niveaux', icon: 'levels', roles: ['admin', 'agent'] },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { to: '/teachers', label: 'Enseignants', icon: 'students', roles: ['admin'] },
      { to: '/admin/trash', label: 'Corbeille', icon: 'trash', roles: ['admin'] },
    ],
  },
  {
    label: 'Compte',
    items: [
      { to: '/me/notifications', label: 'Mes notifications', icon: 'notifications', roles: ['admin', 'agent', 'teacher', 'student'] },
      { to: '/me/profile', label: 'Mon profil', icon: 'profile', roles: ['admin', 'agent', 'teacher', 'student'] },
    ],
  },
]

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth()
  const userRoles = user?.roles ?? []

  // Build filtered sections: drop items the user can't access; drop sections that end up empty.
  const visibleSections = SECTIONS
    .map((s) => ({
      ...s,
      items: s.items.filter((item) => item.roles.some((r) => userRoles.includes(r))),
    }))
    .filter((s) => s.items.length > 0)

  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [open])

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={[
          'flex flex-col w-60 shrink-0 bg-mesh-dark text-slate-100 transition-transform relative',
          'fixed inset-y-0 left-0 z-40 md:static md:translate-x-0',
          'border-r border-white/5',
          open ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        ].join(' ')}
      >
        <div className="px-5 py-5 border-b border-white/5 flex items-center gap-3 relative">
          <GraduationCap size={28} strokeWidth={1.75} className="text-brand-400 shrink-0" />
          <div className="w-px h-7 bg-brand-400/70 shrink-0" aria-hidden="true" />
          <div className="leading-tight flex-1 min-w-0">
            <div className="font-display font-bold tracking-tight text-base">
              <span className="text-brand-400">Campus</span>
              <span className="text-white">Flow</span>
            </div>
            <div className="text-[10px] text-slate-400 uppercase tracking-[0.18em] font-medium">
              Espace {primaryRoleLabel(userRoles)}
            </div>
          </div>
          <button
            onClick={onClose}
            className="md:hidden p-1 rounded text-slate-300 hover:bg-white/10"
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3">
          <ul className="space-y-0.5 px-3">
            {visibleSections.map((section, sectionIdx) => (
              <li key={section.label ?? `section-${sectionIdx}`}>
                {section.label && (
                  <div className="text-[10px] uppercase tracking-[0.18em] font-bold text-slate-500 px-3 mt-4 mb-1.5 flex items-center gap-2">
                    <span>{section.label}</span>
                    <span className="flex-1 h-px bg-gradient-to-r from-slate-700/40 to-transparent" />
                  </div>
                )}
                <ul className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = ICONS[item.icon]
                    return (
                      <li key={item.to}>
                        <NavLink
                          to={item.to}
                          end={item.end}
                          onClick={onClose}
                          className={({ isActive }) =>
                            [
                              'group relative flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all',
                              isActive
                                ? 'bg-brand-500/20 text-white font-semibold shadow-sm'
                                : 'text-slate-300 hover:bg-white/5 hover:text-white',
                            ].join(' ')
                          }
                        >
                          {({ isActive }) => (
                            <>
                              {isActive && (
                                <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-brand-400" />
                              )}
                              {Icon ? (
                                <Icon
                                  size={17}
                                  strokeWidth={isActive ? 2 : 1.75}
                                  className={isActive ? 'text-brand-300' : 'text-slate-400 group-hover:text-slate-200'}
                                />
                              ) : null}
                              <span>{item.label}</span>
                            </>
                          )}
                        </NavLink>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </nav>

        <div className="px-4 py-3 border-t border-white/5 text-[11px] text-slate-400 flex items-center justify-between">
          <span>v0.1 · PFE Tac-Tic</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
        </div>
      </aside>
    </>
  )
}

function primaryRoleLabel(roles) {
  if (roles.includes('admin')) return 'admin'
  if (roles.includes('agent')) return 'scolarité'
  if (roles.includes('teacher')) return 'enseignant'
  if (roles.includes('student')) return 'étudiant'
  return 'utilisateur'
}
