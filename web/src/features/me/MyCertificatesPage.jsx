import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { FileText, Plus, AlertCircle } from 'lucide-react'
import { listMyCertificateRequests, createMyCertificateRequest } from './api'
import PageHeader from '../../ui/PageHeader'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { Field, Select, Textarea } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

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
  ready: 'Prête à retirer',
  rejected: 'Rejetée',
}

function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function NewRequestModal({ onClose }) {
  const queryClient = useQueryClient()
  const [type, setType] = useState('attestation_presence')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: () => createMyCertificateRequest({ type, reason: reason || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'certificate-requests'] })
      notifySuccess('Demande envoyée à la scolarité.')
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
      if (!Object.keys(flat).length) notifyError("Échec de l'envoi.")
    },
  })

  function submit(e) {
    e.preventDefault()
    setErrors({})
    mutation.mutate()
  }

  return (
    <Modal open={true} onClose={onClose} title="Nouvelle demande de certificat" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Type de certificat" required error={errors.type}>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </Field>

        <Field label="Motif (facultatif)" hint="Précisez l'usage prévu (visa, stage, bourse…)." error={errors.reason}>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="Ex : pour ma demande de visa Schengen…"
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button variant="success" type="submit" loading={mutation.isPending}>
            Envoyer la demande
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function MyCertificatesPage() {
  const [page, setPage] = useState(1)
  const [openNew, setOpenNew] = useState(false)
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'certificate-requests', { page }],
    queryFn: () => listMyCertificateRequests({ page, perPage: 15 }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mes certificats" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  const requests = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Mes certificats"
        description="Demandez à la scolarité une attestation de présence, un relevé de notes, etc."
        actions={
          <Button icon={Plus} onClick={() => setOpenNew(true)}>
            Nouvelle demande
          </Button>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && error.response?.status !== 404 && <ErrorBlock />}

      {!isLoading && !error && requests.length === 0 && (
        <EmptyState
          icon={FileText}
          title="Aucune demande en cours."
          description="Cliquez sur « Nouvelle demande » pour soumettre votre première demande."
        />
      )}

      {!isLoading && !error && requests.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Type</TH>
                <TH>Motif</TH>
                <TH>Statut</TH>
                <TH>Demandée le</TH>
                <TH>Traitée le</TH>
                <TH>Note de la scolarité</TH>
              </TR>
            </THead>
            <TBody>
              {requests.map((r) => (
                <TR key={r.id}>
                  <TD className="font-medium text-slate-800">
                    {TYPE_LABELS[r.type] ?? r.type}
                  </TD>
                  <TD className="text-slate-600 max-w-xs truncate" title={r.reason ?? ''}>
                    {r.reason ?? <span className="italic text-slate-400">—</span>}
                  </TD>
                  <TD>
                    <Badge tone={STATUS_TONES[r.status] ?? 'slate'}>
                      {STATUS_LABELS[r.status] ?? r.status}
                    </Badge>
                  </TD>
                  <TD className="text-xs text-slate-500 whitespace-nowrap">
                    {formatDateTime(r.created_at)}
                  </TD>
                  <TD className="text-xs text-slate-500 whitespace-nowrap">
                    {formatDateTime(r.processed_at)}
                  </TD>
                  <TD className="text-xs text-slate-600 max-w-xs truncate" title={r.agent_note ?? ''}>
                    {r.agent_note ?? <span className="italic text-slate-400">—</span>}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

      {openNew && <NewRequestModal onClose={() => setOpenNew(false)} />}
    </div>
  )
}
