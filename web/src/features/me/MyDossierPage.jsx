import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  IdCard, GraduationCap, AlertCircle, BookOpen, CalendarClock, MapPin,
  TrendingUp, FileWarning, CalendarDays, Trophy, ArrowRight, Building2,
  Phone, Cake, Users, User as UserIcon,
} from 'lucide-react'
import {
  getMyStudent, listMyEnrollments, getMySchedule, getMyDashboard,
  listMyEventRegistrations,
} from './api'
import { KIND_LABEL, KIND_TONE } from '../course-sessions/kind'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const GENDER_LABELS = { M: 'Masculin', F: 'Féminin', X: 'Autre' }

const STATUS_TONES = {
  enrolled: 'emerald',
  repeating: 'amber',
  withdrawn: 'red',
  graduated: 'indigo',
}
const STATUS_LABELS = {
  enrolled: 'Inscrit',
  repeating: 'Redoublement',
  withdrawn: 'Retiré',
  graduated: 'Diplômé',
}

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function formatPercent(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${(rate * 100).toFixed(1)}%`
}

/* ─── Section header (icon + title + optional action) ────────────────── */

function SectionHeader({ icon: Icon, title, action, accent = 'sky' }) {
  const accents = {
    sky: 'from-brand-500 to-brand-600 shadow-brand-500/20',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/20',
    amber: 'from-amber-500 to-orange-600 shadow-amber-500/20',
    fuchsia: 'from-brand-600 to-brand-700 shadow-brand-600/20',
    indigo: 'from-brand-500 to-brand-600 shadow-brand-500/20',
    red: 'from-red-500 to-rose-600 shadow-red-500/20',
  }
  return (
    <CardHeader className="bg-gradient-to-br from-slate-50/80 to-white">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className={`grid place-items-center w-9 h-9 rounded-xl bg-gradient-to-br ${accents[accent]} text-white shadow-md shrink-0`}>
            <Icon size={17} strokeWidth={2} />
          </span>
          <h3 className="text-sm font-bold text-slate-800 tracking-tight">{title}</h3>
        </div>
        {action}
      </div>
    </CardHeader>
  )
}

/* ─── Hero identity ────────────────────────────────────────────────────── */

function IdentityHero({ student }) {
  const initial = (student.user?.name ?? '?').charAt(0).toUpperCase()
  return (
    <Card className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 text-white border-0 shadow-[0_14px_40px_-14px_rgba(79,70,229,0.5)]">
      <div className="absolute inset-0 bg-dots opacity-25 mix-blend-soft-light" aria-hidden />
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-brand-400/30 blur-3xl animate-float" aria-hidden />
      <div className="absolute -bottom-20 left-32 w-72 h-72 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />
      <CardBody className="relative">
        <div className="flex items-start gap-4 flex-wrap">
          <div className="relative shrink-0">
            <span className="w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-sm border-2 border-white/30 text-white text-3xl font-display font-bold grid place-items-center shadow-lg">
              {initial}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs uppercase tracking-[0.18em] text-white/70 font-bold">Profil étudiant</div>
            <h2 className="text-2xl md:text-3xl font-display font-bold tracking-tight mt-1">
              {student.user?.name}
            </h2>
            <div className="text-sm text-white/85 mt-1">{student.user?.email}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-xs font-semibold tabular-nums">
                <IdCard size={12} /> {student.student_number}
              </span>
              {student.birth_date && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-xs">
                  <Cake size={12} /> {formatDate(student.birth_date)}
                </span>
              )}
              {student.gender && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-xs">
                  <UserIcon size={12} /> {GENDER_LABELS[student.gender] ?? student.gender}
                </span>
              )}
              {student.phone && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 backdrop-blur-sm text-xs">
                  <Phone size={12} /> {student.phone}
                </span>
              )}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

/* ─── Section "Mon parcours" ───────────────────────────────────────────── */

function ParcoursSection({ enrollments }) {
  if (enrollments.length === 0) {
    return (
      <Card>
        <SectionHeader icon={GraduationCap} title="Mon parcours académique" accent="indigo" />
        <CardBody>
          <p className="text-sm text-slate-500 italic">Aucune inscription enregistrée.</p>
        </CardBody>
      </Card>
    )
  }

  // Display the most recent enrollment first; rest are history.
  const sorted = [...enrollments].sort((a, b) =>
    String(b.academic_year?.name ?? '').localeCompare(String(a.academic_year?.name ?? ''))
  )
  const current = sorted[0]
  const history = sorted.slice(1)

  return (
    <Card>
      <SectionHeader icon={GraduationCap} title="Mon parcours académique" accent="indigo" />
      <CardBody className="space-y-4">
        {/* Current enrollment — featured */}
        <div className="rounded-xl bg-gradient-to-br from-brand-50 to-brand-50 border border-brand-200/60 p-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] font-bold text-brand-700">
                Année en cours
              </div>
              <div className="text-xl font-display font-bold text-slate-900 mt-1">
                {current.academic_year?.name ?? '—'}
              </div>
            </div>
            {current.status && (
              <Badge tone={STATUS_TONES[current.status] ?? 'slate'}>
                {STATUS_LABELS[current.status] ?? current.status}
              </Badge>
            )}
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 pt-4 border-t border-brand-200/40">
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500 font-bold flex items-center gap-1">
                <Building2 size={11} /> Département
              </dt>
              <dd className="text-sm font-semibold text-slate-800 mt-1">
                {current.department?.name ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Spécialité</dt>
              <dd className="text-sm text-slate-800 mt-1">
                {current.specialty?.name ?? <span className="text-slate-400 italic">Tronc commun</span>}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Niveau</dt>
              <dd className="text-sm font-semibold text-slate-800 mt-1">
                {current.level?.name ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-wider text-slate-500 font-bold flex items-center gap-1">
                <Users size={11} /> Groupe
              </dt>
              <dd className="text-sm font-semibold text-slate-800 mt-1">
                {current.class_group?.name ?? <span className="text-slate-400 italic">Pas encore</span>}
              </dd>
            </div>
          </dl>
        </div>

        {/* History */}
        {history.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-600 hover:text-slate-900 font-medium select-none">
              Historique ({history.length} {history.length > 1 ? 'années' : 'année'})
            </summary>
            <ul className="mt-3 space-y-2">
              {history.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/60">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-700">{e.academic_year?.name}</span>
                    <Badge tone="indigo">{e.department?.name}</Badge>
                    {e.specialty?.name && <Badge tone="fuchsia">{e.specialty.name}</Badge>}
                    <Badge tone="sky">{e.level?.name}</Badge>
                  </div>
                  {e.status && (
                    <Badge tone={STATUS_TONES[e.status] ?? 'slate'}>
                      {STATUS_LABELS[e.status] ?? e.status}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardBody>
    </Card>
  )
}

/* ─── Section "Matières & enseignants" ─────────────────────────────────── */

function SubjectsSection({ sessions }) {
  // Build a map subject_id → { subject, teachers Set, sessions count }
  const map = new Map()
  for (const s of sessions) {
    if (!s.subject) continue
    const id = s.subject.id
    if (!map.has(id)) {
      map.set(id, { subject: s.subject, teachers: new Map(), count: 0 })
    }
    const entry = map.get(id)
    entry.count++
    if (s.teacher) entry.teachers.set(s.teacher.id, s.teacher)
  }
  const items = Array.from(map.values()).sort((a, b) =>
    (a.subject.name ?? '').localeCompare(b.subject.name ?? '')
  )

  return (
    <Card>
      <SectionHeader
        icon={BookOpen}
        title="Mes matières et enseignants"
        accent="amber"
        action={
          <span className="text-xs text-slate-500">
            <span className="font-bold text-slate-800 tabular-nums">{items.length}</span> matière{items.length > 1 ? 's' : ''}
          </span>
        }
      />
      <CardBody className="p-0">
        {items.length === 0 ? (
          <div className="p-5">
            <p className="text-sm text-slate-500 italic">Aucune matière sur la semaine en cours.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map(({ subject, teachers, count }) => {
              const teacherList = Array.from(teachers.values())
              return (
                <li key={subject.id} className="px-5 py-3 hover:bg-slate-50/60">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800">{subject.name}</div>
                      {subject.code && (
                        <code className="inline-block text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded mt-1">
                          {subject.code}
                        </code>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {teacherList.length === 0 ? (
                          <span className="text-xs text-slate-400 italic">Aucun enseignant assigné</span>
                        ) : (
                          teacherList.map((t) => (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 text-xs text-slate-700"
                            >
                              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-brand-500 to-brand-600 text-white text-[9px] font-bold grid place-items-center">
                                {(t.name ?? '?').charAt(0).toUpperCase()}
                              </span>
                              {t.name}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <Badge tone="indigo">
                      {count} séance{count > 1 ? 's' : ''}/sem
                    </Badge>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  )
}

/* ─── Section "Emploi du temps" — vue compacte ────────────────────────── */

function ScheduleSection({ sessions }) {
  // Group by ISO date for the current week.
  const today = new Date()
  const monday = new Date(today)
  const day = monday.getDay()
  monday.setDate(monday.getDate() + (day === 0 ? -6 : 1 - day))
  monday.setHours(0, 0, 0, 0)

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const iso = d.toISOString().slice(0, 10)
    const todayIso = today.toISOString().slice(0, 10)
    return {
      iso,
      label: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][i],
      dayNum: d.getDate(),
      isToday: iso === todayIso,
      sessions: sessions
        .filter((s) => s.session_date === iso)
        .sort((a, b) => a.start_time.localeCompare(b.start_time)),
    }
  })

  const totalSessions = sessions.length

  return (
    <Card>
      <SectionHeader
        icon={CalendarClock}
        title="Mon emploi du temps"
        accent="sky"
        action={
          <Link to="/me/schedule" className="text-xs text-brand-700 hover:text-brand-900 font-medium inline-flex items-center gap-1">
            Vue complète <ArrowRight size={12} />
          </Link>
        }
      />
      <CardBody className="p-3 md:p-4">
        {totalSessions === 0 ? (
          <p className="text-sm text-slate-500 italic text-center py-4">Aucune séance cette semaine.</p>
        ) : (
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => (
              <div
                key={d.iso}
                className={`rounded-lg p-1.5 min-h-[90px] flex flex-col gap-1 ${
                  d.isToday
                    ? 'bg-gradient-to-b from-amber-50 to-amber-50/30 ring-1 ring-amber-300/60'
                    : 'bg-slate-50/60'
                }`}
              >
                <div className="text-center pb-1.5 border-b border-slate-200/60">
                  <div className={`text-[9px] uppercase tracking-wider font-bold ${d.isToday ? 'text-amber-700' : 'text-slate-500'}`}>
                    {d.label}
                  </div>
                  <div className={`text-sm font-display font-bold tabular-nums ${d.isToday ? 'text-amber-800' : 'text-slate-800'}`}>
                    {d.dayNum}
                  </div>
                </div>
                <div className="flex-1 flex flex-col gap-0.5">
                  {d.sessions.length === 0 ? (
                    <div className="text-center text-[10px] text-slate-300 italic py-1">—</div>
                  ) : (
                    d.sessions.map((s) => {
                      const kind = s.kind ?? 'course'
                      const tone = KIND_TONE[kind] ?? 'sky'
                      const isExam = kind === 'exam'
                      return (
                        <div
                          key={s.id}
                          className={`rounded px-1 py-0.5 text-[10px] leading-tight ${
                            isExam
                              ? 'bg-red-100 text-red-900 ring-1 ring-red-300'
                              : `bg-${tone}-50 text-${tone}-900`
                          }`}
                          title={`${s.start_time} ${s.subject?.name ?? ''}`}
                        >
                          <div className="font-bold tabular-nums">{s.start_time}</div>
                          <div className="truncate">{s.subject?.name ?? '—'}</div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

/* ─── Section "Absences" ──────────────────────────────────────────────── */

function AbsencesSection({ kpis }) {
  const items = [
    { label: 'Présences', value: kpis?.present_count ?? 0, tone: 'emerald' },
    { label: 'Retards', value: kpis?.late_count ?? 0, tone: 'amber' },
    { label: 'Absences', value: kpis?.absent_count ?? 0, tone: 'red' },
    { label: 'À justifier', value: kpis?.absences_without_justification ?? 0, tone: 'red' },
  ]
  const tones = {
    emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    amber: 'text-amber-700 bg-amber-50 border-amber-200',
    red: 'text-red-700 bg-red-50 border-red-200',
  }

  return (
    <Card>
      <SectionHeader
        icon={TrendingUp}
        title="Mes absences"
        accent="emerald"
        action={
          <Link to="/me/absences" className="text-xs text-brand-700 hover:text-brand-900 font-medium inline-flex items-center gap-1">
            Détail <ArrowRight size={12} />
          </Link>
        }
      />
      <CardBody className="space-y-4">
        <div className="text-center py-2">
          <div className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Taux de présence global</div>
          <div className={`text-4xl font-display font-bold tabular-nums mt-1 ${
            kpis?.attendance_rate === null || kpis?.attendance_rate >= 0.8 ? 'text-emerald-700' :
            kpis?.attendance_rate >= 0.6 ? 'text-amber-700' : 'text-red-700'
          }`}>
            {formatPercent(kpis?.attendance_rate)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            sur {kpis?.total_marks ?? 0} pointage{(kpis?.total_marks ?? 0) > 1 ? 's' : ''}
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {items.map((it) => (
            <div key={it.label} className={`rounded-lg border px-3 py-2 ${tones[it.tone]}`}>
              <div className="text-[10px] uppercase tracking-wider font-bold opacity-80">{it.label}</div>
              <div className="text-xl font-display font-bold tabular-nums mt-0.5">{it.value}</div>
            </div>
          ))}
        </div>
        {(kpis?.pending_justifications ?? 0) > 0 && (
          <div className="text-xs px-3 py-2 rounded-lg bg-brand-50 border border-brand-200 text-brand-800 inline-flex items-center gap-1.5">
            <FileWarning size={12} />
            <span><strong>{kpis.pending_justifications}</strong> justification{kpis.pending_justifications > 1 ? 's' : ''} en attente de validation</span>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

/* ─── Section "Événements" ────────────────────────────────────────────── */

function EventsSection({ registrations }) {
  const upcoming = registrations
    .filter((r) => r.status === 'active' && r.event && !r.event.cancelled_at && new Date(r.event.starts_at) >= new Date())
    .sort((a, b) => new Date(a.event.starts_at) - new Date(b.event.starts_at))
    .slice(0, 3)

  return (
    <Card>
      <SectionHeader
        icon={CalendarDays}
        title="Mes événements"
        accent="fuchsia"
        action={
          <Link to="/me/events" className="text-xs text-brand-700 hover:text-brand-900 font-medium inline-flex items-center gap-1">
            Tous mes événements <ArrowRight size={12} />
          </Link>
        }
      />
      {upcoming.length === 0 ? (
        <CardBody>
          <p className="text-sm text-slate-500 italic">Aucune inscription active à venir.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">
          {upcoming.map((r) => (
            <li key={r.id} className="px-5 py-3 hover:bg-slate-50/60">
              <Link to={`/events/${r.event.id}`} className="block">
                <div className="font-medium text-slate-800 text-sm">{r.event.title}</div>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock size={11} /> {formatDateTime(r.event.starts_at)}
                  </span>
                  {r.event.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} /> {r.event.location}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ─── Section "Notes & résultats" — placeholder ───────────────────────── */

function GradesSection() {
  return (
    <Card>
      <SectionHeader icon={Trophy} title="Mes notes et résultats" accent="amber" />
      <CardBody>
        <div className="text-center py-6">
          <div className="inline-grid place-items-center w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 mb-3">
            <Trophy size={20} />
          </div>
          <h4 className="text-sm font-semibold text-slate-800">Bientôt disponible</h4>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            La saisie et l'affichage des notes par devoir/examen sont en cours de développement.
          </p>
        </div>
      </CardBody>
    </Card>
  )
}

/* ─── Page ────────────────────────────────────────────────────────────── */

export default function MyDossierPage() {
  const studentQuery = useQuery({
    queryKey: ['me', 'student'],
    queryFn: getMyStudent,
    retry: false,
  })

  const enrollmentsQuery = useQuery({
    queryKey: ['me', 'enrollments'],
    queryFn: () => listMyEnrollments(),
    retry: false,
    enabled: studentQuery.isSuccess,
  })

  const scheduleQuery = useQuery({
    queryKey: ['me', 'schedule', 'dossier-week'],
    queryFn: () => getMySchedule(),
    retry: false,
    enabled: studentQuery.isSuccess,
  })

  const dashboardQuery = useQuery({
    queryKey: ['me', 'dashboard'],
    queryFn: getMyDashboard,
    retry: false,
    enabled: studentQuery.isSuccess,
  })

  const eventsQuery = useQuery({
    queryKey: ['me', 'event-registrations', 'dossier'],
    queryFn: () => listMyEventRegistrations({ status: 'active', perPage: 10 }),
    retry: false,
    enabled: studentQuery.isSuccess,
  })

  if (studentQuery.isLoading) {
    return <div className="p-6 lg:p-8"><LoadingBlock /></div>
  }

  if (studentQuery.error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mon dossier" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  if (studentQuery.error) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mon dossier" />
        <ErrorBlock />
      </div>
    )
  }

  const student = studentQuery.data
  const enrollments = enrollmentsQuery.data?.data ?? []
  const sessions = scheduleQuery.data?.data ?? []
  const kpis = dashboardQuery.data?.kpis
  const registrations = eventsQuery.data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Mon dossier"
        description="Vue d'ensemble de mon parcours, mes cours, mes absences et mes événements."
      />

      <IdentityHero student={student} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ParcoursSection enrollments={enrollments} />
        <SubjectsSection sessions={sessions} />
      </div>

      <ScheduleSection sessions={sessions} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AbsencesSection kpis={kpis} />
        <EventsSection registrations={registrations} />
      </div>

      <GradesSection />
    </div>
  )
}
