import { useMemo, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  ChevronLeft, ChevronRight, CalendarDays, MapPin, BookOpen, AlertCircle, Calendar,
} from 'lucide-react'
import { getMySchedule } from './api'
import { KIND_LABEL, KIND_TONE } from '../course-sessions/kind'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody } from '../../ui/Card'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const DAY_LABELS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

/** Returns the ISO Monday for the given Date (local time). */
function startOfWeek(date) {
  const d = new Date(date)
  const day = d.getDay() // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day // shift to Monday
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}

function toISODate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatRange(from, to) {
  const opts = { day: '2-digit', month: 'long' }
  const fromStr = from.toLocaleDateString('fr-FR', opts)
  const toStr = to.toLocaleDateString('fr-FR', { ...opts, year: 'numeric' })
  return `${fromStr} → ${toStr}`
}

function isSameDay(d1, d2) {
  return d1.getFullYear() === d2.getFullYear()
    && d1.getMonth() === d2.getMonth()
    && d1.getDate() === d2.getDate()
}

const KIND_BLOCK_STYLE = {
  course: 'border-brand-200 bg-brand-50 text-brand-900',
  td: 'border-brand-200 bg-brand-50 text-brand-900',
  tp: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  exam: 'border-red-300 bg-red-50 text-red-900 ring-1 ring-red-200',
}

function SessionBlock({ session }) {
  const kind = session.kind ?? 'course'
  const style = KIND_BLOCK_STYLE[kind] ?? KIND_BLOCK_STYLE.course
  const isExam = kind === 'exam'
  return (
    <div className={`relative rounded-md border ${style} p-2 text-xs hover:shadow-sm transition-shadow`}>
      <div className="flex items-center gap-1.5 font-semibold">
        <BookOpen size={11} />
        <span className="truncate">{session.subject?.name ?? '—'}</span>
        {kind !== 'course' && (
          <span className={`ml-auto text-[10px] px-1.5 py-0.5 rounded-full font-bold tracking-wide ${isExam ? 'bg-red-600 text-white shadow-[0_0_0_2px_rgba(255,255,255,0.6)]' : 'bg-white/60'}`}>
            {KIND_LABEL[kind]}
          </span>
        )}
      </div>
      <div className="text-[11px] opacity-80 mt-0.5">
        {session.start_time} – {session.end_time}
      </div>
      {session.room && (
        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
          <MapPin size={10} /> {session.room}
        </div>
      )}
      {session.teacher?.name && (
        <div className="text-[11px] text-slate-500 truncate mt-0.5">{session.teacher.name}</div>
      )}
    </div>
  )
}

function DayColumn({ date, sessions, isToday }) {
  return (
    <div className={`flex flex-col gap-2 min-h-[120px] p-2 rounded-md ${isToday ? 'bg-amber-50/60 ring-1 ring-amber-200' : 'bg-white'}`}>
      <div className={`text-xs font-semibold tracking-wider uppercase ${isToday ? 'text-amber-700' : 'text-slate-500'}`}>
        {DAY_LABELS[(date.getDay() + 6) % 7]}
        <span className="block text-[10px] text-slate-400 mt-0.5">{date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {sessions.length === 0 ? (
          <span className="text-[11px] italic text-slate-400">—</span>
        ) : (
          sessions.map((s) => <SessionBlock key={s.id} session={s} />)
        )}
      </div>
    </div>
  )
}

export default function MySchedulePage() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()))
  const weekEnd = useMemo(() => addDays(weekStart, 6), [weekStart])
  const today = new Date()

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'schedule', { from: toISODate(weekStart), to: toISODate(weekEnd) }],
    queryFn: () => getMySchedule({ from: toISODate(weekStart), to: toISODate(weekEnd) }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  // Bucket sessions by day index (0=Mon..6=Sun) for fast column rendering.
  // Must be declared BEFORE any early return so the hook order stays stable.
  const sessionsByDay = useMemo(() => {
    const buckets = Array.from({ length: 7 }, () => [])
    const list = data?.data ?? []
    list.forEach((s) => {
      const d = new Date(s.session_date + 'T00:00:00')
      const isoIdx = (d.getDay() + 6) % 7 // Mon=0..Sun=6
      buckets[isoIdx].push(s)
    })
    return buckets
  }, [data])

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mon emploi du temps" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <PageHeader
        title="Mon emploi du temps"
        description="Planning des séances de mes groupes pour la semaine."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={ChevronLeft}
              onClick={() => setWeekStart(addDays(weekStart, -7))}
              aria-label="Semaine précédente"
            >
              Précédente
            </Button>
            <Button
              variant="secondary"
              icon={Calendar}
              onClick={() => setWeekStart(startOfWeek(new Date()))}
              aria-label="Cette semaine"
            >
              Aujourd'hui
            </Button>
            <Button
              variant="secondary"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
              aria-label="Semaine suivante"
            >
              Suivante <ChevronRight size={14} />
            </Button>
          </div>
        }
      />

      <Card>
        <CardBody>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700 mb-3">
            <CalendarDays size={16} className="text-brand-600" />
            <span>Semaine du {formatRange(weekStart, weekEnd)}</span>
            {data?.data && (
              <Badge tone="indigo">{data.data.length} séance{data.data.length > 1 ? 's' : ''}</Badge>
            )}
          </div>

          {isLoading && <LoadingBlock />}
          {error && error.response?.status !== 404 && <ErrorBlock />}

          {!isLoading && !error && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
              {sessionsByDay.map((daySessions, idx) => {
                const date = addDays(weekStart, idx)
                return (
                  <DayColumn
                    key={idx}
                    date={date}
                    sessions={daySessions}
                    isToday={isSameDay(date, today)}
                  />
                )
              })}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
