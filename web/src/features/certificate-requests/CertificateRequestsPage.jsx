import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CheckCircle2, XCircle, FileSearch, FileCheck2 } from 'lucide-react'
import { listCertificateRequests, processCertificateRequest } from './api'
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

const TYPE_LABELS = {
  attestation_presence: 'Attestation de présence',
  attestation_scolarite: 'Attestation de scolarité',
  attestation_reussite: 'Attestation de réussite',
  releve_notes: 'Relevé de notes',
  attestation_stage: 'Attestation de stage',
}

const STATUS_TONES = {
  pending: 'amber',
  approved: 'sky',
  ready: 'emerald',
  rejected: 'red',
}

const STATUS_LABELS = {
  pending: 'En attente',
  approved: 'Acceptée',
  ready: 'Prête',
  rejected: 'Rejetée',
}

function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function ProcessModal({ request, defaultDecision, onClose }) {
  const queryClient = useQueryClient()
  const [decision, setDecision] = useState(defaultDecision ?? 'ready')
  const [note, setNote] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      processCertificateRequest(request.id, { status: decision, agent_note: note || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificate-requests'] })
      const label = decision === 'rejected' ? 'rejetée' : 'traitée'
      notifySuccess(`Demande ${label}.`)
      onClose()
    },
    onError: (err) => notifyError(err),
  })

  function submit(e) {
    e.preventDefault()
    mutation.mutate()
  }

  const studentName = request.student?.user?.name ?? '—'
  const studentNumber = request.student?.student_number ?? ''
  const isReject = decision === 'rejected'

  return (
    <Modal open={true} onClose={onClose} title="Traiter la demande" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
          <div>
            <span className="text-slate-500">Étudiant :</span>{' '}
            <span className="font-medium">{studentName}</span>
            {studentNumber && <span className="text-xs text-slate-500 ml-2">{studentNumber}</span>}
          </div>
          <div>
            <span className="text-slate-500">Type :</span>{' '}
            <span className="font-medium">{TYPE_LABELS[request.type] ?? request.type}</span>
          </div>
          {request.reason && (
            <div className="pt-1">
              <span className="text-slate-500">Motif :</span>{' '}
              <span className="italic">{request.reason}</span>
            </div>
          )}
        </div>

        <Field label="Décision" required>
          <Select value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="ready">Marquer comme prête</option>
            <option value="approved">Accepter (en cours de préparation)</option>
            <option value="rejected">Rejeter</option>
          </Select>
        </Field>

        <Field
          label="Note pour l'étudiant"
          hint={isReject ? "Recommandé : indiquez la raison du rejet." : 'Optionnel.'}
        >
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
        </Field>

        {mutation.error && (
          <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            {mutation.error?.response?.data?.message ?? 'Échec du traitement.'}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button
            variant={isReject ? 'danger' : 'success'}
            icon={isReject ? XCircle : CheckCircle2}
            type="submit"
            loading={mutation.isPending}
          >
            {isReject ? 'Rejeter' : 'Confirmer'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function CertificateRequestsPage() {
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('pending')
  const [openItem, setOpenItem] = useState(null)
  const [defaultDecision, setDefaultDecision] = useState('ready')

  const { data, isLoading, error } = useQuery({
    queryKey: ['certificate-requests', { page, status: statusFilter }],
    queryFn: () => listCertificateRequests({ page, perPage: 15, status: statusFilter || undefined }),
    placeholderData: keepPreviousData,
  })

  const items = data?.data ?? []

  function changeStatus(s) {
    setStatusFilter(s)
    setPage(1)
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Demandes de certificats"
        description="Traitez les demandes d'attestations soumises par les étudiants."
        actions={
          <Select value={statusFilter} onChange={(e) => changeStatus(e.target.value)}>
            <option value="pending">En attente</option>
            <option value="approved">Acceptées</option>
            <option value="ready">Prêtes</option>
            <option value="rejected">Rejetées</option>
            <option value="">Toutes</option>
          </Select>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={FileSearch}
          title="Aucune demande."
          description={
            statusFilter === 'pending'
              ? 'Aucune demande en attente.'
              : 'Aucune demande ne correspond au filtre.'
          }
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Étudiant</TH>
                <TH>Type</TH>
                <TH>Motif</TH>
                <TH>Statut</TH>
                <TH>Demandée le</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {items.map((r) => {
                const student = r.student
                const isOpen = r.status === 'pending' || r.status === 'approved'
                return (
                  <TR key={r.id}>
                    <TD>
                      <div className="font-medium text-slate-800">{student?.user?.name ?? '—'}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{student?.student_number}</div>
                    </TD>
                    <TD className="font-medium text-slate-800">
                      {TYPE_LABELS[r.type] ?? r.type}
                    </TD>
                    <TD className="max-w-xs">
                      <span className="text-sm text-slate-600 italic line-clamp-2">
                        {r.reason ?? '—'}
                      </span>
                    </TD>
                    <TD>
                      <Badge tone={STATUS_TONES[r.status] ?? 'slate'}>
                        {STATUS_LABELS[r.status] ?? r.status}
                      </Badge>
                    </TD>
                    <TD className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(r.created_at)}
                    </TD>
                    <TD className="text-right">
                      {isOpen && (
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => { setOpenItem(r); setDefaultDecision('ready') }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                          >
                            <FileCheck2 size={14} /> Traiter
                          </button>
                          <button
                            onClick={() => { setOpenItem(r); setDefaultDecision('rejected') }}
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
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

      {openItem && (
        <ProcessModal
          request={openItem}
          defaultDecision={defaultDecision}
          onClose={() => setOpenItem(null)}
        />
      )}
    </div>
  )
}
