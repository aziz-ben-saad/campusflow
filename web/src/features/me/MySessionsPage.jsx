import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  CalendarClock, ClipboardCheck, X, CheckCircle2, AlertCircle, Clock,
} from 'lucide-react'
import { listMySessions } from './api'
import { KindBadge } from '../course-sessions/kind'
import PageHeader from '../../ui/PageHeader'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { useAuth } from '../auth/AuthProvider'

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function isoToday() {
  return new Date().toISOString().slice(0, 10)
}

function isoMonday() {
  const d = new Date()
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? -6 : 1 - day))
  return d.toISOString().slice(0, 10)
}

function isoSunday() {
  const d = new Date()
  const day = d.getDay()
  d.setDate(d.getDate() + (day === 0 ? 0 : 7 - day))
  return d.toISOString().slice(0, 10)
}

/**
 * Returns 'pointee' (already marked), 'a-pointer' (past or today, no marks yet),
 * or 'future' (future session — too early to mark).
 */
function sessionStatus(s) {
  const today = isoToday()
  if (s.session_date > today) return 'future'
  if ((s.marks_count ?? 0) > 0) return 'pointee'
  return 'a-pointer'
}

function StatusBadge({ status }) {
  if (status === 'pointee') {
    return (
      <Badge tone="emerald">
        <CheckCircle2 size={11} /> Pointée
      </Badge>
    )
  }
  if (status === 'a-pointer') {
    return (
      <Badge tone="amber">
        <AlertCircle size={11} /> À pointer
      </Badge>
    )
  }
  return (
    <Badge tone="slate">
      <Clock size={11} /> Future
    </Badge>
  )
}

const QUICK_FILTERS = [
  { key: 'all', label: 'Toutes' },
  { key: 'today', label: "Aujourd'hui" },
  { key: 'week', label: 'Cette semaine' },
]

export default function MySessionsPage() {
  // useAuth still pulled (page used to gate a Nouvelle séance button on
  // teacher role; that's admin-only since 2026-05-07 and lives on the
  // admin /course-sessions page).
  useAuth()
  const [page, setPage] = useState(1)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [quick, setQuick] = useState('all')

  function applyQuickFilter(key) {
    setQuick(key)
    setPage(1)
    if (key === 'today') {
      const today = isoToday()
      setFrom(today)
      setTo(today)
    } else if (key === 'week') {
      setFrom(isoMonday())
      setTo(isoSunday())
    } else {
      setFrom('')
      setTo('')
    }
  }

  // Manual date edit clears the quick-filter highlight.
  function setFromManual(value) {
    setFrom(value)
    setPage(1)
    setQuick('all')
  }
  function setToManual(value) {
    setTo(value)
    setPage(1)
    setQuick('all')
  }

  const filterParams = { from: from || undefined, to: to || undefined }
  const hasFilter = Boolean(from || to)

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'sessions', { page, from, to }],
    queryFn: () => listMySessions({ page, perPage: 15, ...filterParams }),
    placeholderData: keepPreviousData,
  })

  const sessions = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Mes séances"
        description="Planning de vos séances de cours et pointage des présences."
      />

      {/* Filter bar — quick filters + date range */}
      <div className="flex flex-wrap items-end gap-3 bg-white border border-slate-200/70 rounded-xl p-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        {/* Quick filters */}
        <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
          {QUICK_FILTERS.map((f) => {
            const active = quick === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => applyQuickFilter(f.key)}
                className={[
                  'px-3 py-1.5 text-xs font-semibold transition border-r border-slate-200 last:border-r-0',
                  active
                    ? 'bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-50',
                ].join(' ')}
              >
                {f.label}
              </button>
            )
          })}
        </div>

        <span className="text-slate-300 self-center">·</span>

        <label className="text-xs font-medium text-slate-600 flex flex-col gap-1">
          Du
          <input
            type="date"
            aria-label="Date de début"
            value={from}
            onChange={(e) => setFromManual(e.target.value)}
            className="border border-slate-300 rounded-md px-2 py-1 text-sm"
          />
        </label>
        <label className="text-xs font-medium text-slate-600 flex flex-col gap-1">
          Au
          <input
            type="date"
            aria-label="Date de fin"
            value={to}
            onChange={(e) => setToManual(e.target.value)}
            className="border border-slate-300 rounded-md px-2 py-1 text-sm"
          />
        </label>
        {hasFilter && (
          <button
            type="button"
            onClick={() => applyQuickFilter('all')}
            className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 px-2 py-1.5 rounded-md hover:bg-slate-100 self-end mb-0.5"
          >
            <X size={14} /> Réinitialiser
          </button>
        )}
      </div>

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && sessions.length === 0 && (
        <EmptyState
          icon={CalendarClock}
          title="Aucune séance."
          description={
            hasFilter
              ? 'Aucune séance trouvée pour cette plage de dates.'
              : 'Aucune séance de cours ne vous est assignée pour le moment.'
          }
        />
      )}

      {!isLoading && !error && sessions.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Date</TH>
                <TH>Créneau</TH>
                <TH>Type</TH>
                <TH>Matière</TH>
                <TH>Groupe</TH>
                <TH>Salle</TH>
                <TH>Statut</TH>
                <TH className="text-right">Action</TH>
              </TR>
            </THead>
            <TBody>
              {sessions.map((s) => {
                const status = sessionStatus(s)
                const isFuture = status === 'future'
                return (
                  <TR key={s.id}>
                    <TD className="font-medium text-slate-800 whitespace-nowrap">{formatDate(s.session_date)}</TD>
                    <TD className="text-slate-600 whitespace-nowrap">
                      <Badge tone="indigo">{s.start_time} – {s.end_time}</Badge>
                    </TD>
                    <TD><KindBadge kind={s.kind} /></TD>
                    <TD>
                      <div className="font-medium text-slate-800">{s.subject?.name ?? '—'}</div>
                      {s.subject?.code && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded">{s.subject.code}</code>
                        </div>
                      )}
                    </TD>
                    <TD>{s.class_group?.name ? <Badge tone="emerald">{s.class_group.name}</Badge> : '—'}</TD>
                    <TD className="text-slate-500">{s.room ?? '—'}</TD>
                    <TD><StatusBadge status={status} /></TD>
                    <TD className="text-right">
                      {isFuture ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-400 bg-slate-50 border border-slate-200 cursor-not-allowed"
                          title="Le pointage sera disponible le jour de la séance."
                        >
                          <Clock size={14} /> Bientôt
                        </span>
                      ) : (
                        <Link
                          to={`/me/sessions/${s.id}/attendance`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                            status === 'pointee'
                              ? 'text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
                              : 'text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 shadow-sm'
                          }`}
                        >
                          <ClipboardCheck size={14} />
                          {status === 'pointee' ? 'Voir / Modifier' : 'Pointer'}
                        </Link>
                      )}
                    </TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

    </div>
  )
}
