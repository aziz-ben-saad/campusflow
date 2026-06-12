import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Save, CheckCircle2, UserCheck, RotateCcw } from 'lucide-react'
import { getSessionAttendance, bulkUpsertAttendance } from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody } from '../../ui/Card'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const STATUS_LABELS = {
  present: 'Présent',
  absent: 'Absent',
  late: 'Retard',
}

const STATUS_TONES = {
  present: 'emerald',
  absent: 'red',
  late: 'amber',
}

const JUSTIFICATION_LABELS = {
  pending: 'Justification en attente',
  approved: 'Justifié',
  rejected: 'Justification refusée',
}

const JUSTIFICATION_TONES = {
  pending: 'amber',
  approved: 'emerald',
  rejected: 'red',
}

const STATUS_BTN = {
  present: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  absent: 'border-red-300 bg-red-50 text-red-800',
  late: 'border-amber-300 bg-amber-50 text-amber-800',
}

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function StudentAvatar({ user }) {
  const initial = (user?.name ?? '?').charAt(0).toUpperCase()
  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt=""
        className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
      />
    )
  }
  return (
    <div
      className="w-10 h-10 rounded-full grid place-items-center text-white font-semibold text-sm bg-gradient-to-br from-brand-500 via-brand-500 to-brand-500 shrink-0"
      aria-hidden="true"
    >
      {initial}
    </div>
  )
}

function StatusPicker({ value, onChange }) {
  return (
    <div className="inline-flex rounded-md overflow-hidden border border-slate-200">
      {Object.keys(STATUS_LABELS).map((status) => {
        const active = value === status
        return (
          <button
            key={status}
            type="button"
            onClick={() => onChange(status)}
            className={[
              'px-3 py-1.5 text-xs font-medium transition border-r border-slate-200 last:border-r-0',
              active ? STATUS_BTN[status] : 'bg-white text-slate-500 hover:bg-slate-50',
            ].join(' ')}
          >
            {STATUS_LABELS[status]}
          </button>
        )
      })}
    </div>
  )
}

export default function AttendancePage() {
  const { sessionId } = useParams()
  const queryClient = useQueryClient()
  // Local overrides on top of the server-derived defaults (one entry per student
  // the user has explicitly clicked). Merging them avoids a setState-in-effect.
  const [overrides, setOverrides] = useState({})
  const [savedAt, setSavedAt] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance', sessionId],
    queryFn: () => getSessionAttendance(sessionId),
    retry: false,
  })

  const initialStatuses = useMemo(() => {
    const init = {}
    for (const row of data?.roster ?? []) {
      init[row.student.id] = row.absence?.status ?? 'present'
    }
    return init
  }, [data])

  const statuses = useMemo(
    () => ({ ...initialStatuses, ...overrides }),
    [initialStatuses, overrides],
  )

  const mutation = useMutation({
    mutationFn: () =>
      bulkUpsertAttendance(
        sessionId,
        Object.entries(statuses).map(([student_id, status]) => ({
          student_id: Number(student_id),
          status,
        })),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance', sessionId] })
      queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] })
      setSavedAt(new Date())
    },
  })

  if (isLoading) {
    return (
      <div className="p-6 lg:p-8">
        <LoadingBlock />
      </div>
    )
  }
  if (error) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Pointage" />
        <ErrorBlock />
      </div>
    )
  }

  const { session, roster } = data
  const counts = Object.values(statuses).reduce(
    (acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }),
    { present: 0, absent: 0, late: 0 },
  )
  const totalRoster = roster.length
  // Late counts as present for the attendance rate (consistent with stats endpoint).
  const attendanceRate = totalRoster > 0
    ? Math.round(((counts.present + counts.late) / totalRoster) * 1000) / 10
    : 0

  function markAllPresent() {
    const all = {}
    for (const row of roster) {
      all[row.student.id] = 'present'
    }
    setOverrides(all)
  }

  function resetToInitial() {
    setOverrides({})
  }

  const hasChanges = Object.keys(overrides).length > 0

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <Link
        to="/me/sessions"
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={14} /> Retour au planning
      </Link>

      <PageHeader
        title="Pointage de la séance"
        description={`${session.subject?.name ?? '—'} · ${formatDate(session.session_date)} · ${session.start_time} – ${session.end_time}`}
        actions={
          <Button
            variant="success"
            icon={Save}
            loading={mutation.isPending}
            disabled={roster.length === 0}
            onClick={() => mutation.mutate()}
          >
            Enregistrer
          </Button>
        }
      />

      {/* Stats hero — live attendance rate + counters */}
      <Card className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand-600 to-brand-800 text-white border-0 shadow-[0_14px_40px_-14px_rgba(79,70,229,0.5)]">
        <div className="absolute inset-0 bg-dots opacity-25 mix-blend-soft-light" aria-hidden />
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-brand-400/30 blur-3xl animate-float" aria-hidden />
        <CardBody className="relative">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-white/70 font-bold">
                Taux de présence
              </div>
              <div className="text-5xl font-display font-bold tabular-nums leading-none mt-1">
                {attendanceRate.toFixed(1)}<span className="text-2xl text-white/70">%</span>
              </div>
              <div className="text-xs text-white/80 mt-2 inline-flex items-center gap-2 flex-wrap">
                <Badge tone="emerald">{session.class_group?.name ?? '—'}</Badge>
                {session.room && <span>· Salle {session.room}</span>}
                <span>· {totalRoster} étudiant{totalRoster > 1 ? 's' : ''}</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 min-w-[260px]">
              <div className="rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 px-3 py-2 text-center">
                <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-200">Présents</div>
                <div className="text-2xl font-display font-bold tabular-nums">{counts.present}</div>
              </div>
              <div className="rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 px-3 py-2 text-center">
                <div className="text-[10px] uppercase tracking-wider font-bold text-amber-200">Retards</div>
                <div className="text-2xl font-display font-bold tabular-nums">{counts.late}</div>
              </div>
              <div className="rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 px-3 py-2 text-center">
                <div className="text-[10px] uppercase tracking-wider font-bold text-red-200">Absents</div>
                <div className="text-2xl font-display font-bold tabular-nums">{counts.absent}</div>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Quick actions */}
      {roster.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="accent" icon={UserCheck} onClick={markAllPresent}>
            Tous présents
          </Button>
          {hasChanges && (
            <Button variant="secondary" icon={RotateCcw} onClick={resetToInitial}>
              Annuler les modifications
            </Button>
          )}
          <span className="text-xs text-slate-500 ml-1">
            Astuce : commencez par « Tous présents » puis modifiez les exceptions.
          </span>
        </div>
      )}

      {savedAt && !mutation.isPending && (
        <div role="status" className="flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 size={16} /> Présences enregistrées à {savedAt.toLocaleTimeString('fr-FR')}.
        </div>
      )}
      {mutation.error && (
        <div role="alert" className="px-4 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
          {mutation.error?.response?.data?.message ?? "Échec de l'enregistrement."}
        </div>
      )}

      {roster.length === 0 ? (
        <EmptyState
          title="Aucun étudiant dans ce groupe."
          description="Aucun étudiant n'est inscrit dans le groupe de cette séance."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-200">
            {roster.map(({ student, absence }) => {
              const current = statuses[student.id]
              return (
                <li key={student.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar user={student.user} />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 truncate">{student.user?.name ?? '—'}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>{student.student_number}</span>
                      {absence && (
                        <>
                          <span>·</span>
                          <span className="italic">déjà pointé :</span>
                          <Badge tone={STATUS_TONES[absence.status] ?? 'slate'}>
                            {STATUS_LABELS[absence.status] ?? absence.status}
                          </Badge>
                        </>
                      )}
                      {absence?.justification && (
                        <Badge
                          tone={JUSTIFICATION_TONES[absence.justification.status] ?? 'slate'}
                          title={absence.justification.reason ?? ''}
                        >
                          {JUSTIFICATION_LABELS[absence.justification.status] ?? absence.justification.status}
                        </Badge>
                      )}
                      </div>
                    </div>
                  </div>
                  <StatusPicker
                    value={current}
                    onChange={(status) => setOverrides((prev) => ({ ...prev, [student.id]: status }))}
                  />
                </li>
              )
            })}
          </ul>
        </Card>
      )}
    </div>
  )
}
