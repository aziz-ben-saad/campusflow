import { Link, Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Building2,
  GraduationCap,
  UserSquare2,
  Users2,
  CalendarClock,
  BookOpen,
  ArrowRight,
  Sparkles,
  IdCard,
  CalendarX,
  FileCheck2,
  Newspaper,
  CalendarDays,
  BarChart3,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import heroImg from '../../assets/image-univ.jpg'
import { listDepartments } from '../departments/api'
import { listSpecialties } from '../specialties/api'
import { listLevels } from '../levels/api'
import { listSubjects } from '../subjects/api'
import { listClassGroups } from '../class-groups/api'
import { listCourseSessions } from '../course-sessions/api'
import { GroupsByDepartmentChart, SessionsByDayChart } from './charts'

function StatCard({ icon: Icon, label, value, to, accent = 'sky' }) {
  const accents = {
    sky: 'text-brand-600 bg-gradient-to-br from-brand-50 to-brand-100/60 ring-brand-200/60',
    emerald: 'text-emerald-600 bg-gradient-to-br from-emerald-50 to-emerald-100/60 ring-emerald-200/60',
    amber: 'text-amber-600 bg-gradient-to-br from-amber-50 to-amber-100/60 ring-amber-200/60',
    indigo: 'text-brand-600 bg-gradient-to-br from-brand-50 to-brand-100/60 ring-brand-200/60',
    fuchsia: 'text-brand-600 bg-gradient-to-br from-brand-50 to-brand-100/60 ring-brand-200/60',
    slate: 'text-slate-600 bg-gradient-to-br from-slate-100 to-slate-200/70 ring-slate-200',
  }
  const card = (
    <div className="group relative bg-white/80 backdrop-blur-sm border border-slate-200/70 rounded-xl p-4 card-hover overflow-hidden cursor-pointer">
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br from-white via-slate-50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.14em] text-slate-500 font-semibold">{label}</div>
          <div className="text-3xl font-bold text-slate-800 mt-1.5 font-display tabular-nums">
            {value === undefined ? <span className="text-slate-300">—</span> : value}
          </div>
        </div>
        <span className={`p-2.5 rounded-xl ring-1 ${accents[accent]} shadow-sm`}>
          <Icon size={18} strokeWidth={1.75} />
        </span>
      </div>
    </div>
  )
  return to ? <Link to={to}>{card}</Link> : card
}

function ActionCard({ icon: Icon, title, description, to, accent = 'sky' }) {
  const accents = {
    sky: { ring: 'hover:ring-brand-300/60', icon: 'from-brand-500 to-brand-600', glow: 'from-brand-100/0 via-brand-100/40 to-transparent' },
    emerald: { ring: 'hover:ring-emerald-300/60', icon: 'from-emerald-500 to-emerald-600', glow: 'from-emerald-100/0 via-emerald-100/40 to-transparent' },
    indigo: { ring: 'hover:ring-brand-300/60', icon: 'from-brand-500 to-brand-600', glow: 'from-brand-100/0 via-brand-100/40 to-transparent' },
    amber: { ring: 'hover:ring-amber-300/60', icon: 'from-amber-500 to-amber-600', glow: 'from-amber-100/0 via-amber-100/40 to-transparent' },
    fuchsia: { ring: 'hover:ring-brand-300/60', icon: 'from-brand-500 to-brand-600', glow: 'from-brand-100/0 via-brand-100/40 to-transparent' },
  }
  const a = accents[accent] ?? accents.sky
  return (
    <Link
      to={to}
      className={`group relative flex items-start gap-3 p-4 bg-white border border-slate-200/70 rounded-xl ring-1 ring-transparent ${a.ring} card-hover overflow-hidden`}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${a.glow} opacity-0 group-hover:opacity-100 transition-opacity`} aria-hidden />
      <span className={`relative shrink-0 p-2.5 rounded-xl bg-gradient-to-br ${a.icon} text-white shadow-md`}>
        <Icon size={18} strokeWidth={2} />
      </span>
      <div className="relative min-w-0 flex-1">
        <div className="font-semibold text-slate-800 flex items-center gap-1.5">
          {title}
          <ArrowRight size={14} className="text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-transform" />
        </div>
        <div className="text-sm text-slate-600 mt-0.5">{description}</div>
      </div>
    </Link>
  )
}

function useTotal(queryKey, fetcher, enabled = true) {
  const q = useQuery({
    queryKey: [...queryKey, { perPage: 1, statsOnly: true }],
    queryFn: () => fetcher({ perPage: 1 }),
    enabled,
  })
  return q.data?.meta?.total
}

export default function Home() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isAdmin = roles.includes('admin')
  const isAgent = roles.includes('agent')
  const isStaff = isAdmin || isAgent
  const isStudent = roles.includes('student')
  const isTeacher = roles.includes('teacher')

  // Pure-student users land directly on their dashboard. Multi-role users (e.g. admin
  // who is also a student) keep the staff overview as their default landing.
  if (isStudent && !isStaff && !isTeacher) {
    return <Navigate to="/me" replace />
  }

  const totalDepartments = useTotal(['departments'], listDepartments)
  const totalSpecialties = useTotal(['specialties'], listSpecialties)
  const totalLevels = useTotal(['levels'], listLevels)
  const totalSubjects = useTotal(['subjects'], listSubjects)
  const totalGroups = useTotal(['class-groups'], listClassGroups)
  const totalSessions = useTotal(['course-sessions'], listCourseSessions)

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-8">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/70 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)]">
        <img
          src={heroImg}
          alt=""
          className="absolute inset-0 h-full w-full object-cover scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/65 to-brand-900/30" />
        <div className="absolute inset-0 bg-dots opacity-30 mix-blend-soft-light" aria-hidden />
        <div className="absolute -top-16 -right-16 w-72 h-72 rounded-full bg-brand-400/20 blur-3xl animate-float" aria-hidden />
        <div className="absolute -bottom-20 left-20 w-80 h-80 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />
        <div className="relative px-6 py-10 md:px-10 md:py-14 text-white">
          <p className="text-sm text-white/80 inline-flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            Bienvenue, <span className="font-medium text-white">{user?.name}</span>.
          </p>
          <h2 className="text-3xl md:text-5xl font-display font-bold mt-2 tracking-tight">
            Vue d'<span className="text-gradient">ensemble</span>
          </h2>
          <p className="mt-3 max-w-xl text-sm md:text-base text-white/85 leading-relaxed">
            Pilotez les inscriptions, le suivi des absences et la vie étudiante depuis un seul endroit.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4">
        <StatCard icon={Building2} label="Départements" value={totalDepartments} to="/departments" accent="sky" />
        <StatCard icon={GraduationCap} label="Spécialités" value={totalSpecialties} to="/specialties" accent="indigo" />
        <StatCard icon={BookOpen} label="Matières" value={totalSubjects} to="/subjects" accent="amber" />
        <StatCard icon={Users2} label="Groupes" value={totalGroups} to="/class-groups" accent="emerald" />
        <StatCard icon={CalendarClock} label="Séances" value={totalSessions} to="/course-sessions" accent="fuchsia" />
        <StatCard icon={UserSquare2} label="Niveaux" value={totalLevels} to="/levels" accent="slate" />
      </section>

      {isStaff && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SessionsByDayChart />
          <GroupsByDepartmentChart />
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-xs font-bold text-slate-500 uppercase tracking-[0.16em] flex items-center gap-2">
          <span className="w-6 h-px bg-gradient-to-r from-brand-400 to-brand-400" />
          Accès rapides
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {isStaff && (
            <ActionCard
              icon={UserSquare2}
              title="Gérer les étudiants"
              description="Inscrire, modifier ou consulter les dossiers étudiants."
              to="/students"
              accent="sky"
            />
          )}
          {isAdmin && (
            <ActionCard
              icon={GraduationCap}
              title="Gérer les enseignants"
              description="Créer, modifier ou supprimer les comptes enseignants."
              to="/teachers"
              accent="indigo"
            />
          )}
          {isAdmin && (
            <ActionCard
              icon={Sparkles}
              title="Distribuer les groupes"
              description="Lancer la répartition automatique des étudiants."
              to="/class-groups/distribute"
              accent="emerald"
            />
          )}
          <ActionCard
            icon={CalendarClock}
            title="Voir les séances"
            description="Consulter le planning des séances de cours."
            to="/course-sessions"
            accent="indigo"
          />
          <ActionCard
            icon={Newspaper}
            title="Actualités"
            description="Lire les dernières actualités de la scolarité."
            to="/news"
            accent="amber"
          />
          <ActionCard
            icon={CalendarDays}
            title="Événements"
            description="Découvrir et s'inscrire aux événements à venir."
            to="/events"
            accent="fuchsia"
          />
          {isStudent && (
            <ActionCard
              icon={Sparkles}
              title="Mon tableau de bord"
              description="Vue synthétique : prochain cours, KPIs, actualités."
              to="/me"
              accent="indigo"
            />
          )}
          {isStudent && (
            <ActionCard
              icon={IdCard}
              title="Mon dossier"
              description="Consulter mes inscriptions et mon historique."
              to="/me/dossier"
              accent="sky"
            />
          )}
          {isStudent && (
            <ActionCard
              icon={CalendarClock}
              title="Mon emploi du temps"
              description="Vue semaine de mes séances de cours."
              to="/me/schedule"
              accent="indigo"
            />
          )}
          {isStudent && (
            <ActionCard
              icon={CalendarX}
              title="Mes absences"
              description="Consulter mes absences et soumettre une justification."
              to="/me/absences"
              accent="indigo"
            />
          )}
          {isStudent && (
            <ActionCard
              icon={BarChart3}
              title="Mes statistiques"
              description="Tableau de bord personnel : présence, breakdown par matière."
              to="/me/stats"
              accent="amber"
            />
          )}
          {isStudent && (
            <ActionCard
              icon={CalendarDays}
              title="Mes événements"
              description="Consulter mes inscriptions actives et passées."
              to="/me/events"
              accent="fuchsia"
            />
          )}
          {isTeacher && (
            <ActionCard
              icon={CalendarClock}
              title="Mes séances"
              description="Consulter mon planning de séances de cours."
              to="/me/sessions"
              accent="indigo"
            />
          )}
          {isStaff && (
            <ActionCard
              icon={FileCheck2}
              title="Justifications"
              description="Valider ou rejeter les justifications soumises."
              to="/justifications"
              accent="emerald"
            />
          )}
          {isStaff && (
            <ActionCard
              icon={BarChart3}
              title="Stats absences"
              description="Tableau de bord des absences par groupe / étudiant / matière."
              to="/stats/absences"
              accent="amber"
            />
          )}
        </div>
      </section>
    </div>
  )
}
