import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CheckCircle2, XCircle, Download, FileSearch, X as XIcon } from 'lucide-react'
import {
  listJustifications,
  validateJustification,
  bulkValidateJustifications,
  justificationFileUrl,
} from './api'
import { notifySuccess, notifyError } from '../../ui/toast'
import PageHeader from '../../ui/PageHeader'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { Field, Textarea, Select } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const TONES = { pending: 'amber', approved: 'emerald', rejected: 'red' }
const LABELS = { pending: 'En attente', approved: 'Validée', rejected: 'Rejetée' }

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function ValidateModal({ justification, defaultDecision, onClose }) {
  const queryClient = useQueryClient()
  const [decision, setDecision] = useState(defaultDecision ?? 'approved')
  const [note, setNote] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      validateJustification(justification.id, { status: decision, validation_note: note || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['justifications'] })
      onClose()
    },
  })

  function submit(e) {
    e.preventDefault()
    mutation.mutate()
  }

  const student = justification.absence?.student?.user?.name ?? '—'
  const session = justification.absence?.course_session

  return (
    <Modal open={true} onClose={onClose} title="Valider la justification" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
          <div><span className="text-slate-500">Étudiant :</span> <span className="font-medium">{student}</span></div>
          <div>
            <span className="text-slate-500">Séance :</span>{' '}
            {session?.subject?.name ?? '—'} ({formatDate(session?.session_date)} · {session?.class_group?.name ?? '—'})
          </div>
          <div className="pt-1">
            <span className="text-slate-500">Motif :</span>{' '}
            <span className="italic">{justification.reason}</span>
          </div>
        </div>

        <Field label="Décision" required>
          <Select value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="approved">Approuver</option>
            <option value="rejected">Rejeter</option>
          </Select>
        </Field>

        <Field
          label="Note interne"
          hint={decision === 'rejected' ? 'Recommandé : indiquez la raison du rejet à l\'étudiant.' : 'Optionnel.'}
        >
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </Field>

        {mutation.error && (
          <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            {mutation.error?.response?.data?.message ?? 'Échec de la validation.'}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button
            variant={decision === 'approved' ? 'success' : 'danger'}
            icon={decision === 'approved' ? CheckCircle2 : XCircle}
            type="submit"
            loading={mutation.isPending}
          >
            {decision === 'approved' ? 'Approuver' : 'Rejeter'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function JustificationsReviewPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('pending')
  const [openItem, setOpenItem] = useState(null)
  const [defaultDecision, setDefaultDecision] = useState('approved')
  const [selectedIds, setSelectedIds] = useState(new Set())

  const { data, isLoading, error } = useQuery({
    queryKey: ['justifications', { page, status: statusFilter }],
    queryFn: () => listJustifications({ page, perPage: 15, status: statusFilter || undefined }),
    placeholderData: keepPreviousData,
  })

  const items = data?.data ?? []
  const pendingItems = useMemo(
    () => (data?.data ?? []).filter((j) => j.status === 'pending'),
    [data],
  )
  const allSelected = pendingItems.length > 0 && pendingItems.every((j) => selectedIds.has(j.id))

  const bulkMutation = useMutation({
    mutationFn: ({ status }) => bulkValidateJustifications({
      ids: Array.from(selectedIds),
      status,
    }),
    onSuccess: (res, vars) => {
      const action = vars.status === 'approved' ? 'approuvée(s)' : 'rejetée(s)'
      notifySuccess(`${res.processed} justification${res.processed > 1 ? 's' : ''} ${action}.${res.skipped > 0 ? ` (${res.skipped} ignorée${res.skipped > 1 ? 's' : ''})` : ''}`)
      setSelectedIds(new Set())
      queryClient.invalidateQueries({ queryKey: ['justifications'] })
      queryClient.invalidateQueries({ queryKey: ['dashboards', 'agent'] })
    },
    onError: (err) => notifyError(err),
  })

  function toggleOne(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  function toggleAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(pendingItems.map((j) => j.id)))
    }
  }

  // Reset selection when page or filter changes.
  function changePage(p) {
    setSelectedIds(new Set())
    setPage(p)
  }
  function changeStatus(s) {
    setSelectedIds(new Set())
    setStatusFilter(s)
    setPage(1)
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Justifications"
        description="Validez ou rejetez les justifications soumises par les étudiants."
        actions={
          <Select value={statusFilter} onChange={(e) => changeStatus(e.target.value)}>
            <option value="pending">En attente</option>
            <option value="approved">Validées</option>
            <option value="rejected">Rejetées</option>
            <option value="">Toutes</option>
          </Select>
        }
      />

      {selectedIds.size > 0 && (
        <div className="sticky top-14 z-10 -mx-2 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-3 shadow-sm">
          <span className="text-sm text-amber-900 font-medium">
            {selectedIds.size} justification{selectedIds.size > 1 ? 's' : ''} sélectionnée{selectedIds.size > 1 ? 's' : ''}
          </span>
          <div className="flex gap-2 ml-auto">
            <Button
              size="xs"
              variant="success"
              icon={CheckCircle2}
              loading={bulkMutation.isPending && bulkMutation.variables?.status === 'approved'}
              onClick={() => bulkMutation.mutate({ status: 'approved' })}
            >
              Approuver tout
            </Button>
            <Button
              size="xs"
              variant="danger"
              icon={XCircle}
              loading={bulkMutation.isPending && bulkMutation.variables?.status === 'rejected'}
              onClick={() => bulkMutation.mutate({ status: 'rejected' })}
            >
              Rejeter tout
            </Button>
            <Button
              size="xs"
              variant="ghost"
              icon={XIcon}
              onClick={() => setSelectedIds(new Set())}
              disabled={bulkMutation.isPending}
            >
              Annuler
            </Button>
          </div>
        </div>
      )}

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={FileSearch}
          title="Aucune justification."
          description={statusFilter === 'pending' ? 'Aucune justification en attente.' : 'Aucune justification ne correspond au filtre.'}
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Tout sélectionner"
                    checked={allSelected}
                    disabled={pendingItems.length === 0}
                    onChange={toggleAll}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                </TH>
                <TH>Étudiant</TH>
                <TH>Séance</TH>
                <TH>Motif</TH>
                <TH>Pièce</TH>
                <TH>Statut</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((j) => {
                const student = j.absence?.student
                const session = j.absence?.course_session
                const isPending = j.status === 'pending'
                return (
                  <TR key={j.id} className={selectedIds.has(j.id) ? 'bg-amber-50/40' : ''}>
                    <TD>
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner la justification ${j.id}`}
                        checked={selectedIds.has(j.id)}
                        disabled={!isPending}
                        onChange={() => toggleOne(j.id)}
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-30"
                      />
                    </TD>
                    <TD>
                      <div className="font-medium text-slate-800">{student?.user?.name ?? '—'}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{student?.student_number}</div>
                    </TD>
                    <TD>
                      <div className="font-medium text-slate-800">{session?.subject?.name ?? '—'}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatDate(session?.session_date)} · {session?.class_group?.name ?? '—'}
                      </div>
                    </TD>
                    <TD className="max-w-xs">
                      <span className="text-sm text-slate-600 italic line-clamp-2">{j.reason}</span>
                    </TD>
                    <TD>
                      {j.has_file ? (
                        <a
                          href={justificationFileUrl(j.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm text-brand-700 hover:text-brand-900"
                        >
                          <Download size={14} /> {j.original_filename ?? 'fichier'}
                        </a>
                      ) : (
                        <span className="text-xs italic text-slate-400">aucune</span>
                      )}
                    </TD>
                    <TD>
                      <Badge tone={TONES[j.status] ?? 'slate'}>{LABELS[j.status] ?? j.status}</Badge>
                    </TD>
                    <TD className="text-right">
                      {j.status === 'pending' && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => { setOpenItem(j); setDefaultDecision('approved') }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                          >
                            <CheckCircle2 size={14} /> Valider
                          </button>
                          <button
                            onClick={() => { setOpenItem(j); setDefaultDecision('rejected') }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-red-800 bg-red-50 border border-red-200 hover:bg-red-100"
                          >
                            <XCircle size={14} /> Rejeter
                          </button>
                        </div>
                      )}
                    </TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
          <Pagination meta={data?.meta} onPageChange={changePage} />
        </>
      )}

      {openItem && (
        <ValidateModal
          justification={openItem}
          defaultDecision={defaultDecision}
          onClose={() => setOpenItem(null)}
        />
      )}
    </div>
  )
}
