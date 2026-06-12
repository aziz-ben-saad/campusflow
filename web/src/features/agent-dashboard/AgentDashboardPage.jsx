import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  UserSquare2,
  FileCheck2,
  Users2,
  CalendarDays,
  AlertCircle,
  ArrowRight,
  Inbox,
  CalendarClock,
  Paperclip,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import { getAgentDashboard } from './api'
import { validateJustification } from '../justifications/api'
import { updateEnrollment } from '../enrollments/api'
import PageHeader from '../../ui/PageHeader'
import Badge from '../../ui/Badge'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

function KpiCard({ icon: Icon, label, value, accent = 'sky', to, urgent = false }) {
  const accents = {
    sky: 'bg-brand-50 text-brand-600 ring-brand-100',
    indigo: 'bg-brand-50 text-brand-600 ring-brand-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    rose: 'bg-rose-50 text-rose-600 ring-rose-100',
  }
  const inner = (
    <div className={`bg-white border rounded-xl p-5 transition-shadow hover:shadow-md ${urgent ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200'}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-500 font-medium">{label}</div>
          <div className="text-3xl font-bold text-slate-800 mt-2">
            {value ?? <span className="text-slate-300">—</span>}
          </div>
        </div>
        <span className={`p-2.5 rounded-lg ring-1 ${accents[accent]}`}>
          <Icon size={18} strokeWidth={1.75} />
        </span>
      </div>
    </div>
  )
  return to ? <Link to={to} className="block">{inner}</Link> : inner
}

function QueueSection({ icon: Icon, title, items, emptyMessage, viewAllTo, renderItem }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <header className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <h3 className="font-semibold text-slate-800 flex items-center gap-2">
          <Icon size={17} className="text-slate-500" strokeWidth={1.75} />
          {title}
          {items.length > 0 && (
            <Badge tone="slate">{items.length}</Badge>
          )}
        </h3>
        <Link
          to={viewAllTo}
          className="text-xs font-medium text-brand-700 hover:text-brand-900 flex items-center gap-1"
        >
          Tout voir <ArrowRight size={12} />
        </Link>
      </header>
      <div className="divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="px-5 py-8 text-sm italic text-slate-500 flex items-center gap-2 justify-center">
            <Inbox size={16} /> {emptyMessage}
          </div>
        ) : (
          items.map(renderItem)
        )}
      </div>
    </section>
  )
}

function QuickAssignGroup({ enrollment, eligibleGroups, onDone, onError }) {
  const [groupId, setGroupId] = useState('')
  const mutation = useMutation({
    mutationFn: () => updateEnrollment(enrollment.id, { class_group_id: Number(groupId) }),
    onSuccess: () => onDone(enrollment),
    onError: (err) => onError(err),
  })

  if (eligibleGroups.length === 0) {
    return (
      <Link
        to="/enrollments"
        className="text-xs italic text-amber-700 hover:text-amber-900 whitespace-nowrap"
        title="Aucun groupe éligible — créez-en un d'abord"
      >
        Aucun groupe — créer
      </Link>
    )
  }

  return (
    <form
      className="flex gap-1.5 shrink-0"
      onSubmit={(e) => {
        e.preventDefault()
        if (!groupId) return
        mutation.mutate()
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <select
        value={groupId}
        onChange={(e) => setGroupId(e.target.value)}
        className="text-xs border border-slate-300 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
        disabled={mutation.isPending}
        aria-label={`Affecter un groupe à ${enrollment.student_name ?? 'l\'étudiant'}`}
      >
        <option value="">— Groupe —</option>
        {eligibleGroups.map((g) => (
          <option key={g.id} value={g.id}>{g.name}</option>
        ))}
      </select>
      <button
        type="submit"
        disabled={!groupId || mutation.isPending}
        className="px-2 py-1 rounded-md text-xs font-medium text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {mutation.isPending ? '…' : 'Affecter'}
      </button>
    </form>
  )
}

function QuickJustificationActions({ id, onDone, onError }) {
  const approve = useMutation({
    mutationFn: () => validateJustification(id, { status: 'approved', validation_note: null }),
    onSuccess: () => onDone('approved'),
    onError: (err) => onError(err),
  })
  const reject = useMutation({
    mutationFn: () => validateJustification(id, { status: 'rejected', validation_note: null }),
    onSuccess: () => onDone('rejected'),
    onError: (err) => onError(err),
  })

  const stop = (e) => { e.preventDefault(); e.stopPropagation() }
  const isPending = approve.isPending || reject.isPending

  return (
    <div className="flex gap-1.5 shrink-0">
      <button
        type="button"
        onClick={(e) => { stop(e); approve.mutate() }}
        disabled={isPending}
        aria-label="Approuver"
        title="Approuver"
        className="p-1.5 rounded-md text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50"
      >
        <CheckCircle2 size={14} />
      </button>
      <button
        type="button"
        onClick={(e) => { stop(e); reject.mutate() }}
        disabled={isPending}
        aria-label="Rejeter"
        title="Rejeter"
        className="p-1.5 rounded-md text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 disabled:opacity-50"
      >
        <XCircle size={14} />
      </button>
    </div>
  )
}

export default function AgentDashboardPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboards', 'agent'],
    queryFn: getAgentDashboard,
    staleTime: 60_000,
  })

  function handleQuickDone(status) {
    notifySuccess(status === 'approved' ? 'Justification approuvée.' : 'Justification rejetée.')
    queryClient.invalidateQueries({ queryKey: ['dashboards', 'agent'] })
    queryClient.invalidateQueries({ queryKey: ['justifications'] })
  }

  function handleAssignDone(enrollment) {
    notifySuccess(`${enrollment.student_name ?? 'Étudiant'} affecté(e) au groupe.`)
    queryClient.invalidateQueries({ queryKey: ['dashboards', 'agent'] })
    queryClient.invalidateQueries({ queryKey: ['enrollments'] })
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <PageHeader
        title="Tableau de bord scolarité"
        description="Vue d'ensemble des dossiers à traiter et de l'activité du moment."
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && data && (
        <>
          {/* KPIs */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard
              icon={UserSquare2}
              label="Étudiants inscrits"
              value={data.stats.students_total}
              accent="sky"
              to="/students"
            />
            <KpiCard
              icon={FileCheck2}
              label="Justifs en attente"
              value={data.stats.pending_justifications}
              accent="amber"
              urgent={data.stats.pending_justifications > 0}
              to="/justifications"
            />
            <KpiCard
              icon={Users2}
              label="Inscriptions sans groupe"
              value={data.stats.enrollments_without_group}
              accent="rose"
              urgent={data.stats.enrollments_without_group > 0}
              to="/enrollments"
            />
            <KpiCard
              icon={CalendarDays}
              label="Événements à venir"
              value={data.stats.upcoming_events}
              accent="indigo"
              to="/events"
            />
          </section>

          {/* Queues */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <QueueSection
              icon={FileCheck2}
              title="Justifications à valider"
              items={data.pending_justifications}
              emptyMessage="Aucune justification en attente."
              viewAllTo="/justifications"
              renderItem={(j) => (
                <div key={j.id} className="px-5 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <Link to="/justifications" className="min-w-0 flex-1 group">
                      <div className="font-medium text-slate-800 truncate group-hover:text-brand-700">
                        {j.student_name ?? '—'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {j.subject_name && <Badge tone="indigo">{j.subject_name}</Badge>}
                        {j.class_group_name && <Badge tone="emerald">{j.class_group_name}</Badge>}
                        {j.session_date && <span>· {formatDate(j.session_date)}</span>}
                        {j.has_file && (
                          <span className="text-slate-400 inline-flex items-center gap-0.5">
                            · <Paperclip size={11} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-1">{j.reason}</p>
                      <div className="text-[10px] text-slate-400 mt-1">
                        soumise {formatDateTime(j.created_at)}
                      </div>
                    </Link>
                    <QuickJustificationActions
                      id={j.id}
                      onDone={handleQuickDone}
                      onError={(err) => notifyError(err)}
                    />
                  </div>
                </div>
              )}
            />

            <QueueSection
              icon={AlertCircle}
              title="Inscriptions à finaliser"
              items={data.enrollments_without_group}
              emptyMessage="Toutes les inscriptions sont rattachées à un groupe."
              viewAllTo="/enrollments"
              renderItem={(e) => (
                <div key={e.id} className="px-5 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <Link to="/enrollments" className="min-w-0 flex-1 group block">
                      <div className="font-medium text-slate-800 truncate group-hover:text-brand-700">
                        {e.student_name ?? '—'}
                        {e.student_number && (
                          <span className="ml-2 text-xs text-slate-400 font-normal">
                            <code className="bg-slate-100 px-1 rounded">{e.student_number}</code>
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        {e.department_name && <Badge tone="sky">{e.department_name}</Badge>}
                        {e.specialty_name && <Badge tone="indigo">{e.specialty_name}</Badge>}
                        {e.level_name && <Badge tone="slate">{e.level_name}</Badge>}
                        {e.academic_year_name && <span className="text-xs">· {e.academic_year_name}</span>}
                      </div>
                    </Link>
                    <QuickAssignGroup
                      enrollment={e}
                      eligibleGroups={e.eligible_groups ?? []}
                      onDone={handleAssignDone}
                      onError={(err) => notifyError(err)}
                    />
                  </div>
                </div>
              )}
            />
          </div>

          <QueueSection
            icon={CalendarClock}
            title="Prochains événements"
            items={data.upcoming_events}
            emptyMessage="Aucun événement publié à venir."
            viewAllTo="/events"
            renderItem={(ev) => {
              const full = ev.capacity > 0 && ev.registrations_count >= ev.capacity
              return (
                <Link
                  key={ev.id}
                  to={`/events`}
                  className="block px-5 py-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800 truncate">{ev.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{formatDateTime(ev.starts_at)}</span>
                        {ev.location && <span>· {ev.location}</span>}
                      </div>
                    </div>
                    <Badge tone={full ? 'red' : 'emerald'}>
                      {ev.registrations_count}/{ev.capacity || '∞'}
                    </Badge>
                  </div>
                </Link>
              )
            }}
          />
        </>
      )}
    </div>
  )
}
