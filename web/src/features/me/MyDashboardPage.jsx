import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  Clock, AlertCircle, BookOpen, MapPin, Bell, Newspaper, CalendarDays,
  TrendingUp, FileWarning, CheckCircle2, ArrowRight, CalendarClock, CalendarX,
  Calendar, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { getMyDashboard, getMySchedule } from './api'
import { KindBadge, KIND_LABEL } from '../course-sessions/kind'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Modal from '../../ui/Modal'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function formatPercent(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${(rate * 100).toFixed(1)}%`
}

function timeUntil(iso) {
  if (!iso) return ''
  const target = new Date(iso)
  const now = new Date()
  const diffMin = Math.floor((target - now) / 60000)
  if (diffMin < 0) return 'passé'
  if (diffMin < 60) return `dans ${diffMin} min`
  if (diffMin < 60 * 24) return `dans ${Math.floor(diffMin / 60)} h ${diffMin % 60} min`
  const days = Math.floor(diffMin / (60 * 24))
  return days === 1 ? 'dans 1 jour' : `dans ${days} jours`
}

function KpiCard({ icon: Icon, label, value, accent, hint, to }) {
  const palette = {
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    red: 'border-red-200 bg-red-50 text-red-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    indigo: 'border-brand-200 bg-brand-50 text-brand-700',
    sky: 'border-brand-200 bg-brand-50 text-brand-700',
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
  }[accent ?? 'slate']

  const inner = (
    <CardBody>
      <div className="flex items-center gap-3">
        <span className={`p-2 rounded-md ${palette}`}>
          <Icon size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="text-xs uppercase tracking-wider text-slate-500">{label}</div>
          <div className="text-2xl font-bold text-slate-800 mt-0.5">{value}</div>
          {hint && <div className="text-xs text-slate-500 mt-1">{hint}</div>}
        </div>
        {to && <ArrowRight size={14} className="text-slate-400 shrink-0" />}
      </div>
    </CardBody>
  )

  return to ? (
    <Link to={to} className="block hover:shadow-sm transition-shadow rounded-lg">
      <Card>{inner}</Card>
    </Link>
  ) : (
    <Card>{inner}</Card>
  )
}

function NextSessionHero({ session, studentName }) {
  if (!session) {
    return (
      <Card className="relative overflow-hidden bg-mesh-dark text-white border-0 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.35)]">
        <div className="absolute inset-0 bg-dots opacity-20 mix-blend-soft-light" aria-hidden />
        <CardBody>
          <div className="relative flex items-center gap-3">
            <span className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/10">
              <CalendarX size={24} className="text-white/90" />
            </span>
            <div>
              <div className="text-sm text-white/80">Bonjour {studentName} 👋</div>
              <div className="text-lg font-semibold">Aucun cours à venir.</div>
              <div className="text-xs text-white/70 mt-1">Profitez de votre temps libre !</div>
            </div>
          </div>
        </CardBody>
      </Card>
    )
  }

  return (
    <Card className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 text-white border-0 shadow-[0_14px_40px_-14px_rgba(79,70,229,0.5)]">
      <div className="absolute inset-0 bg-dots opacity-25 mix-blend-soft-light" aria-hidden />
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-brand-400/30 blur-3xl animate-float" aria-hidden />
      <div className="absolute -bottom-16 left-32 w-72 h-72 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />
      <CardBody className="relative">
        <div className="text-sm text-white/85 inline-flex items-center gap-2 flex-wrap">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.8)]" />
          Bonjour {studentName} — votre prochain {session.kind === 'exam' ? 'examen' : 'cours'}
          {session.kind && session.kind !== 'course' && (
            <span className={`ml-1 inline-flex items-center text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full ${session.kind === 'exam' ? 'bg-red-500 text-white shadow-md shadow-red-500/40 animate-pulse' : 'bg-white/20 backdrop-blur-sm'}`}>
              {KIND_LABEL[session.kind]}
            </span>
          )}
        </div>
        <div className="flex items-start justify-between gap-4 mt-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 text-2xl md:text-3xl font-display font-bold tracking-tight">
              <span className="p-2 rounded-lg bg-white/15 backdrop-blur-sm">
                <BookOpen size={22} />
              </span>
              <span>{session.subject?.name ?? '—'}</span>
            </div>
            <div className="flex items-center gap-3 flex-wrap mt-4 text-sm text-white/90">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
                <CalendarClock size={13} />
                {formatDate(session.session_date)} · {session.start_time} – {session.end_time}
              </span>
              {session.class_group?.name && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
                  {session.class_group.name}
                </span>
              )}
              {session.room && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
                  <MapPin size={13} /> {session.room}
                </span>
              )}
              {session.teacher?.name && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm">
                  {session.teacher.name}
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase tracking-[0.18em] text-white/70 font-semibold">Démarre</div>
            <div className="text-xl font-bold mt-1 inline-flex items-center gap-1.5 font-display tabular-nums">
              <Clock size={16} />
              {timeUntil(`${session.session_date}T${session.start_time}:00`)}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

/* ─── Ma semaine ─────────────────────────────────────────────────────────
 * Mini-grille horizontale 7 colonnes (lun → dim) — vue compacte de la
 * semaine en cours. Aujourd'hui surligné, examens en rouge avec ring.
 * ─────────────────────────────────────────────────────────────────────── */

const KIND_DOT = {
  course: 'bg-brand-500',
  td: 'bg-brand-500',
  tp: 'bg-emerald-500',
  exam: 'bg-red-500',
}

const KIND_BLOCK = {
  course: 'border-l-brand-500 bg-brand-50/70 hover:bg-brand-50',
  td: 'border-l-brand-500 bg-brand-50/70 hover:bg-brand-50',
  tp: 'border-l-emerald-500 bg-emerald-50/70 hover:bg-emerald-50',
  exam: 'border-l-red-500 bg-red-50/70 hover:bg-red-50 ring-1 ring-red-200',
}

const SHORT_DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

function startOfWeekMonday(date) {
  const d = new Date(date)
  const day = d.getDay() // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function isoDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function MiniSession({ s, onClick }) {
  const kind = s.kind ?? 'course'
  const isExam = kind === 'exam'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`block w-full text-left border-l-2 ${KIND_BLOCK[kind] ?? KIND_BLOCK.course} rounded-r-md px-2 py-1.5 transition-all hover:shadow-sm`}
      title={`${s.subject?.name ?? ''} · ${KIND_LABEL[kind]} · ${s.room ?? ''}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[10px] font-bold tabular-nums text-slate-700 tracking-tight">
          {s.start_time}
        </span>
        {isExam && (
          <span className="text-[8px] font-extrabold tracking-wider uppercase px-1 rounded bg-red-600 text-white">
            EX
          </span>
        )}
      </div>
      <div className="text-[11px] font-semibold text-slate-800 truncate leading-tight mt-0.5">
        {s.subject?.name ?? '—'}
      </div>
      {s.room && (
        <div className="text-[10px] text-slate-500 flex items-center gap-0.5 mt-0.5 truncate">
          <MapPin size={9} /> {s.room}
        </div>
      )}
    </button>
  )
}

const FULL_DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

const KIND_ROW_BG = {
  course: 'bg-brand-50/70 border-brand-200',
  td: 'bg-brand-50/70 border-brand-200',
  tp: 'bg-emerald-50/70 border-emerald-200',
  exam: 'bg-red-50/80 border-red-300 ring-1 ring-red-200',
}

function DayDetailModal({ day, onClose }) {
  if (!day) return null

  const dayName = FULL_DAYS[(day.date.getDay() + 6) % 7]
  const fullDate = day.date.toLocaleDateString('fr-FR', {
    day: '2-digit', month: 'long', year: 'numeric',
  })

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={`${dayName} ${fullDate}`}
      size="lg"
    >
      {day.sessions.length === 0 ? (
        <div className="text-center py-8">
          <div className="inline-grid place-items-center w-12 h-12 rounded-full bg-slate-100 text-slate-400 mb-3">
            <CalendarX size={20} />
          </div>
          <p className="text-sm text-slate-600">Aucune séance ce jour.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="text-xs text-slate-500 mb-3">
            <span className="font-bold text-slate-800">{day.sessions.length}</span> séance{day.sessions.length > 1 ? 's' : ''} programmée{day.sessions.length > 1 ? 's' : ''}.
          </div>
          {day.sessions.map((s) => {
            const kind = s.kind ?? 'course'
            const isExam = kind === 'exam'
            return (
              <div
                key={s.id}
                className={`relative border rounded-lg p-3 ${KIND_ROW_BG[kind] ?? KIND_ROW_BG.course} transition-colors`}
              >
                <div className="flex items-start gap-3">
                  {/* Heure colonne gauche */}
                  <div className="shrink-0 text-center min-w-[64px] py-1">
                    <div className={`text-base font-bold tabular-nums ${isExam ? 'text-red-700' : 'text-slate-800'}`}>
                      {s.start_time}
                    </div>
                    <div className="text-[10px] text-slate-500 tabular-nums">
                      → {s.end_time}
                    </div>
                  </div>
                  {/* Contenu */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-slate-900 truncate">
                            {s.subject?.name ?? '—'}
                          </h4>
                          <KindBadge kind={kind} />
                        </div>
                        {s.subject?.code && (
                          <code className="inline-block text-[10px] text-slate-500 bg-white/70 px-1 py-0.5 rounded mt-0.5">
                            {s.subject.code}
                          </code>
                        )}
                      </div>
                      {isExam && (
                        <span className="text-[10px] font-extrabold tracking-wider uppercase px-2 py-0.5 rounded-full bg-red-600 text-white shadow-sm shadow-red-500/30 animate-pulse">
                          Examen
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      {s.room && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} className="text-slate-500" />
                          <span className="font-medium text-slate-700">{s.room}</span>
                        </span>
                      )}
                      {s.teacher?.name && (
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-slate-400" />
                          {s.teacher.name}
                        </span>
                      )}
                      {s.class_group?.name && (
                        <span className="inline-flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-slate-400" />
                          {s.class_group.name}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div className="mt-5 pt-4 border-t border-slate-200 flex justify-end">
        <Link
          to="/me/schedule"
          onClick={onClose}
          className="text-sm text-brand-700 hover:text-brand-900 font-medium inline-flex items-center gap-1"
        >
          Ouvrir l'emploi du temps complet <ArrowRight size={14} />
        </Link>
      </div>
    </Modal>
  )
}

function WeekTimeline() {
  const today = new Date()
  const [weekOffset, setWeekOffset] = useState(0)
  const [selectedDay, setSelectedDay] = useState(null)

  const baseMonday = startOfWeekMonday(today)
  const monday = new Date(baseMonday)
  monday.setDate(baseMonday.getDate() + weekOffset * 7)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)

  const fromIso = isoDate(monday)
  const toIso = isoDate(sunday)

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'schedule', { from: fromIso, to: toIso }],
    queryFn: () => getMySchedule({ from: fromIso, to: toIso }),
    retry: false,
  })

  const sessions = data?.data ?? []
  const todayIso = isoDate(today)

  // Group sessions by ISO date.
  const byDate = sessions.reduce((acc, s) => {
    const k = s.session_date
    if (!acc[k]) acc[k] = []
    acc[k].push(s)
    return acc
  }, {})

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const iso = isoDate(d)
    return {
      date: d,
      iso,
      label: SHORT_DAYS[i],
      dayNum: d.getDate(),
      isToday: iso === todayIso,
      sessions: (byDate[iso] ?? []).sort((a, b) => a.start_time.localeCompare(b.start_time)),
    }
  })

  const totalSessions = sessions.length
  const examCount = sessions.filter((s) => s.kind === 'exam').length
  const rangeLabel = `${monday.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })} → ${sunday.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}`
  const isCurrentWeek = weekOffset === 0

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-gradient-to-br from-slate-50/80 to-white">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-md shadow-brand-500/20 shrink-0">
              <Calendar size={17} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-800 leading-tight">Ma semaine</h3>
              <p className="text-[11px] text-slate-500">{rangeLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 hidden md:inline">
              <span className="font-bold text-slate-800 tabular-nums">{totalSessions}</span> séances
              {examCount > 0 && (
                <> · <span className="font-bold text-red-600 tabular-nums">{examCount}</span> examen{examCount > 1 ? 's' : ''}</>
              )}
            </span>
            {/* Navigation prev / today / next */}
            <div className="inline-flex items-center rounded-lg border border-slate-200/80 bg-white/60 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setWeekOffset((o) => o - 1)}
                className="px-1.5 py-1 hover:bg-slate-100 text-slate-600 transition-colors"
                aria-label="Semaine précédente"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                disabled={isCurrentWeek}
                className={`px-2 py-1 text-[11px] font-semibold border-l border-r border-slate-200/80 transition-colors ${
                  isCurrentWeek ? 'bg-amber-50 text-amber-800' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Aujourd'hui
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((o) => o + 1)}
                className="px-1.5 py-1 hover:bg-slate-100 text-slate-600 transition-colors"
                aria-label="Semaine suivante"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            <Link to="/me/schedule" className="hidden sm:inline-flex items-center gap-1 text-brand-700 hover:text-brand-900 font-medium ml-1">
              Voir tout <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </CardHeader>
      <CardBody className="p-3 md:p-4">
        {isLoading && <p className="text-sm text-slate-500 italic text-center py-6">Chargement…</p>}
        {error && !isLoading && <p className="text-sm text-red-600 text-center py-6">Erreur de chargement.</p>}
        {!isLoading && !error && (
          <div className="grid grid-cols-7 gap-1.5 md:gap-2">
            {days.map((day) => (
              <div
                key={day.iso}
                className={`rounded-lg p-1.5 md:p-2 min-h-[110px] flex flex-col gap-1 transition-colors ${
                  day.isToday
                    ? 'bg-gradient-to-b from-amber-50 to-amber-50/30 ring-1 ring-amber-300/60 shadow-sm'
                    : 'bg-slate-50/50 hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className="flex flex-col items-center pb-1.5 border-b border-slate-200/60 w-full hover:bg-white/50 rounded-t-md -m-0.5 mb-0.5 px-0.5 py-0.5 transition-colors group"
                  aria-label={`Voir les séances du ${day.label} ${day.dayNum}`}
                >
                  <span className={`text-[10px] uppercase tracking-wider font-bold group-hover:text-brand-700 transition-colors ${day.isToday ? 'text-amber-700' : 'text-slate-500'}`}>
                    {day.label}
                  </span>
                  <span className={`text-base font-display font-bold leading-none mt-0.5 tabular-nums group-hover:text-brand-800 transition-colors ${day.isToday ? 'text-amber-800' : 'text-slate-800'}`}>
                    {day.dayNum}
                  </span>
                  {day.isToday && (
                    <span className="text-[9px] font-extrabold tracking-wider uppercase mt-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-white shadow-sm">
                      Aujourd'hui
                    </span>
                  )}
                </button>
                <div className="flex-1 flex flex-col gap-1 min-h-0">
                  {day.sessions.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className="text-center text-[10px] text-slate-300 py-2 italic hover:text-slate-400 hover:bg-white/40 rounded transition-colors"
                      aria-label={`Aucune séance le ${day.label} ${day.dayNum}`}
                    >
                      —
                    </button>
                  ) : (
                    day.sessions.map((s) => (
                      <MiniSession key={s.id} s={s} onClick={() => setSelectedDay(day)} />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {/* Legend */}
        {!isLoading && !error && totalSessions > 0 && (
          <div className="flex items-center gap-3 md:gap-4 mt-3 pt-3 border-t border-slate-200/60 text-[10px] text-slate-600 flex-wrap">
            <span className="font-semibold text-slate-500 uppercase tracking-wider">Légende</span>
            {Object.entries(KIND_LABEL).map(([k, label]) => (
              <span key={k} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${KIND_DOT[k]}`} />
                {label}
              </span>
            ))}
            <span className="ml-auto text-slate-400 italic hidden md:inline">
              Cliquez sur un jour pour voir les détails →
            </span>
          </div>
        )}
      </CardBody>
      <DayDetailModal day={selectedDay} onClose={() => setSelectedDay(null)} />
    </Card>
  )
}

function UpcomingSessionsList({ sessions }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <CalendarClock size={14} /> Prochains cours
          </h3>
          <Link to="/me/schedule" className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1">
            Voir tout <ArrowRight size={12} />
          </Link>
        </div>
      </CardHeader>
      {sessions.length === 0 ? (
        <CardBody>
          <p className="text-sm text-slate-500 italic">Aucune séance planifiée.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sessions.map((s) => (
            <li key={s.id} className="px-5 py-3 hover:bg-slate-50">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 text-sm flex items-center gap-2 flex-wrap">
                    {s.subject?.name ?? '—'}
                    {s.kind && s.kind !== 'course' && <KindBadge kind={s.kind} />}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>{formatDate(s.session_date)}</span>
                    <span>·</span>
                    <span>{s.start_time} – {s.end_time}</span>
                    {s.room && (<><span>·</span><span>{s.room}</span></>)}
                  </div>
                </div>
                {s.class_group?.name && <Badge tone="emerald">{s.class_group.name}</Badge>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function LatestNewsList({ news }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <Newspaper size={14} /> Dernières actualités
          </h3>
          <Link to="/news" className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1">
            Voir tout <ArrowRight size={12} />
          </Link>
        </div>
      </CardHeader>
      {news.length === 0 ? (
        <CardBody>
          <p className="text-sm text-slate-500 italic">Aucune actualité.</p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">
          {news.map((n) => (
            <li key={n.id} className="px-5 py-3 hover:bg-slate-50">
              <Link to="/news" className="block">
                <div className="font-medium text-slate-800 text-sm line-clamp-1">{n.title}</div>
                {n.excerpt && (
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.excerpt}</p>
                )}
                <div className="text-xs text-slate-400 mt-1">
                  {formatDateTime(n.published_at)} · {n.author?.name}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function NotificationsList({ notifications, count }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <Bell size={14} /> Notifications
            {count > 0 && <Badge tone="red">{count}</Badge>}
          </h3>
          <Link to="/me/notifications" className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1">
            Voir tout <ArrowRight size={12} />
          </Link>
        </div>
      </CardHeader>
      {notifications.length === 0 ? (
        <CardBody>
          <p className="text-sm text-slate-500 italic flex items-center gap-2">
            <CheckCircle2 size={14} className="text-emerald-500" /> Aucune notification non lue.
          </p>
        </CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">
          {notifications.map((n) => (
            <li key={n.id} className="px-5 py-3 hover:bg-slate-50">
              <div className="flex items-start gap-2">
                <span className="p-1 rounded-md bg-red-50 text-red-600 mt-0.5">
                  <CalendarX size={12} />
                </span>
                <div className="flex-1 min-w-0">
                  {n.payload?.type === 'event_cancelled' ? (
                    <>
                      <div className="font-medium text-slate-800 text-sm">Événement annulé</div>
                      <div className="text-xs text-slate-600 mt-0.5">« {n.payload.event_title} »</div>
                    </>
                  ) : (
                    <div className="font-medium text-slate-800 text-sm">{n.type}</div>
                  )}
                  <div className="text-xs text-slate-400 mt-1">{formatDateTime(n.created_at)}</div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function SuggestedEvents({ events }) {
  if (events.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
            <CalendarDays size={14} /> Événements suggérés
          </h3>
          <Link to="/events" className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1">
            Voir tout <ArrowRight size={12} />
          </Link>
        </div>
      </CardHeader>
      <ul className="divide-y divide-slate-100">
        {events.map((e) => (
          <li key={e.id} className="px-5 py-3 hover:bg-slate-50">
            <Link to="/events" className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-slate-800 text-sm">{e.title}</div>
                <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                  <CalendarClock size={11} />
                  {formatDateTime(e.starts_at)}
                  {e.location && <><span>·</span><MapPin size={11} /><span>{e.location}</span></>}
                </div>
              </div>
              <Badge tone={e.is_full ? 'red' : 'emerald'}>
                {e.registered_count}/{e.capacity}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export default function MyDashboardPage() {
  const { user } = useAuth()
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'dashboard'],
    queryFn: getMyDashboard,
    retry: false,
    refetchOnWindowFocus: true,
  })

  if (isLoading) return <div className="p-6 lg:p-8"><LoadingBlock /></div>

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mon tableau de bord" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }
  if (error) return <div className="p-6 lg:p-8"><ErrorBlock /></div>

  const k = data.kpis

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <NextSessionHero session={data.next_session} studentName={data.student.name} />

      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard
          icon={TrendingUp}
          label="Présence"
          value={formatPercent(k.attendance_rate)}
          accent={k.attendance_rate === null || k.attendance_rate >= 0.8 ? 'emerald' : 'amber'}
          hint={k.total_marks > 0 ? `${k.total_marks} pointage${k.total_marks > 1 ? 's' : ''}` : 'aucun pointage'}
          to="/me/stats"
        />
        <KpiCard
          icon={FileWarning}
          label="À justifier"
          value={k.absences_without_justification}
          accent={k.absences_without_justification > 0 ? 'red' : 'slate'}
          hint={k.pending_justifications > 0 ? `+ ${k.pending_justifications} en attente` : null}
          to="/me/absences"
        />
        <KpiCard
          icon={CalendarDays}
          label="Mes événements"
          value={k.upcoming_registered_events}
          accent="indigo"
          hint="à venir"
          to="/me/events"
        />
        <KpiCard
          icon={Bell}
          label="Notifications"
          value={k.unread_notifications}
          accent={k.unread_notifications > 0 ? 'red' : 'slate'}
          hint="non lues"
          to="/me/notifications"
        />
      </section>

      <WeekTimeline />

      <AcademicCalendarCard calendar={data.academic_calendar} />

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <UpcomingSessionsList sessions={data.upcoming_sessions ?? []} />
        <LatestNewsList news={data.latest_news ?? []} />
        <NotificationsList
          notifications={data.unread_notifications ?? []}
          count={k.unread_notifications}
        />
      </section>

      <SuggestedEvents events={data.suggested_events ?? []} />
    </div>
  )
}

function formatDateLong(iso) {
  if (!iso) return '—'
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

const DEADLINE_TYPE_LABEL = {
  devoir: 'Devoir',
  examen: 'Examen',
  controle: 'Contrôle',
  tp: 'TP',
}

const DEADLINE_TYPE_TONE = {
  devoir: 'sky',
  examen: 'red',
  controle: 'amber',
  tp: 'indigo',
}

function formatShortDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function AcademicCalendarCard({ calendar }) {
  if (!calendar) {
    return null
  }
  const progress = Math.max(0, Math.min(100, calendar.progress_pct ?? 0))
  const events = calendar.events ?? []

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-rose-50 text-rose-600">
              <Calendar size={16} strokeWidth={2} />
            </span>
            <h3 className="text-base font-semibold text-slate-800 uppercase tracking-wider">
              Calendrier académique
            </h3>
            {calendar.is_current && <Badge tone="emerald">en cours</Badge>}
          </div>
          <div className="text-xs text-slate-500">Année {calendar.name}</div>
        </div>
      </CardHeader>
      <CardBody className="space-y-4">
        {/* Year progress — kept compact */}
        <div>
          <div className="flex items-baseline justify-between mb-1.5">
            <div className="text-xs text-slate-500">
              {formatDateLong(calendar.starts_on)} → {formatDateLong(calendar.ends_on)}
            </div>
            {progress != null && (
              <div className="text-xs font-semibold text-slate-700 tabular-nums">{progress}%</div>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-brand-500 via-brand-500 to-brand-500 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Events timeline (vertical line + colored dots) */}
        {events.length === 0 ? (
          <p className="text-sm italic text-slate-500">Aucun événement académique programmé.</p>
        ) : (
          <ol className="relative">
            <div className="absolute left-[6.75rem] top-2 bottom-2 w-px bg-slate-200" aria-hidden="true" />
            {events.map((ev) => (
              <li key={ev.id} className="relative flex items-start gap-4 py-3 first:pt-1 last:pb-1">
                <div className="w-24 shrink-0 text-xs leading-tight tabular-nums">
                  <div className={ev.is_past ? 'text-slate-400' : 'text-slate-700 font-medium'}>
                    {formatShortDate(ev.starts_on)}
                  </div>
                  {ev.ends_on && (
                    <div className={ev.is_past ? 'text-slate-300' : 'text-slate-500'}>
                      {formatShortDate(ev.ends_on)}
                    </div>
                  )}
                </div>
                <span
                  className="relative shrink-0 z-10 block w-3.5 h-3.5 rounded-full border-2 border-white mt-0.5"
                  style={{
                    boxShadow: ev.is_past
                      ? '0 0 0 2px #cbd5e1'
                      : `0 0 0 2px ${ev.color}`,
                    backgroundColor: ev.is_past ? '#e2e8f0' : 'transparent',
                  }}
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className={`text-sm leading-snug ${ev.is_past ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                    {ev.title}
                  </div>
                  {ev.description && (
                    <p className={`text-xs mt-0.5 ${ev.is_past ? 'text-slate-300' : 'text-slate-500'}`}>
                      {ev.description}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  )
}
