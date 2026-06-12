import { useQuery } from '@tanstack/react-query'
import { Users2, CalendarClock, CheckCircle2, AlertCircle, Clock } from 'lucide-react'
import { getClassGroupDashboard } from './api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/**
 * Read-only monitoring dashboard for a single class group, scoped to admin/agent.
 * Aggregates: enrollment count, 30-day attendance, sessions counts, next 5 sessions.
 */
export default function ClassGroupDashboardModal({ classGroup, onClose }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['class-group-dashboard', classGroup.id],
    queryFn: () => getClassGroupDashboard(classGroup.id),
    retry: false,
  })

  return (
    <Modal open={true} onClose={onClose} title={`Tableau — ${classGroup.name}`} size="xl">
      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}
      {data && (
        <div className="space-y-5">
          {/* KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Kpi icon={Users2} label="Étudiants" value={data.students_count} tone="indigo" />
            <Kpi
              icon={CheckCircle2}
              label="Présence (30j)"
              value={data.attendance_30d?.rate_percent != null ? `${data.attendance_30d.rate_percent}%` : '—'}
              tone="emerald"
            />
            <Kpi icon={CalendarClock} label="Séances total" value={data.sessions_total} tone="sky" />
            <Kpi icon={Clock} label="À venir" value={data.sessions_ahead} tone="amber" />
          </div>

          {/* Attendance breakdown */}
          {data.attendance_30d?.total_marks > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
              <div className="text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">
                Détail des pointages — 30 derniers jours
                <span className="ml-2 text-slate-400 normal-case font-normal">
                  ({data.attendance_30d.sessions_in_window} séance{data.attendance_30d.sessions_in_window > 1 ? 's' : ''})
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone="emerald">{data.attendance_30d.present} présent{data.attendance_30d.present > 1 ? 's' : ''}</Badge>
                <Badge tone="amber">{data.attendance_30d.late} retard{data.attendance_30d.late > 1 ? 's' : ''}</Badge>
                <Badge tone="red">{data.attendance_30d.absent} absent{data.attendance_30d.absent > 1 ? 's' : ''}</Badge>
                <Badge tone="slate">total {data.attendance_30d.total_marks}</Badge>
              </div>
            </div>
          )}

          {/* Next sessions */}
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-500 font-bold mb-2 flex items-center gap-1.5">
              <CalendarClock size={13} /> Prochaines séances
            </div>
            {(!data.next_sessions || data.next_sessions.length === 0) ? (
              <p className="text-sm italic text-slate-500 px-2">Aucune séance à venir planifiée.</p>
            ) : (
              <ul className="border border-slate-200 rounded-md divide-y divide-slate-100">
                {data.next_sessions.map((s) => (
                  <li key={s.id} className="px-4 py-2.5 flex items-center gap-3 flex-wrap">
                    <span className="font-medium text-slate-800 truncate flex-1 min-w-0">
                      {s.subject?.name ?? '—'}
                    </span>
                    {s.kind && s.kind === 'exam' && <Badge tone="red"><AlertCircle size={11} className="inline" /> Examen</Badge>}
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(s.session_date)} · {s.start_time}–{s.end_time}
                    </span>
                    {s.room && <span className="text-xs text-slate-500">· {s.room}</span>}
                    {s.teacher?.name && <span className="text-xs text-slate-500">· {s.teacher.name}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button variant="secondary" onClick={onClose}>Fermer</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Kpi({ icon: Icon, label, value, tone }) {
  const tones = {
    indigo: 'bg-brand-50 text-brand-700 border-brand-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    sky: 'bg-brand-50 text-brand-700 border-brand-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
  }
  return (
    <div className={`px-3 py-2.5 rounded-lg border ${tones[tone] ?? tones.indigo}`}>
      <div className="flex items-center gap-2">
        <Icon size={15} />
        <span className="text-[11px] uppercase tracking-wider font-bold">{label}</span>
      </div>
      <div className="text-2xl font-bold tabular-nums mt-1">{value ?? '—'}</div>
    </div>
  )
}
