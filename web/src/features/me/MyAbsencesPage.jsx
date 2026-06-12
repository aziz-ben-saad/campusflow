import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CalendarX, Upload, FileText, AlertCircle, RefreshCw } from 'lucide-react'
import { listMyAbsences, uploadMyJustification, deleteMyJustification } from './api'
import PageHeader from '../../ui/PageHeader'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { Field, Textarea } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const ABSENCE_TONES = { present: 'emerald', absent: 'red', late: 'amber' }
const ABSENCE_LABELS = { present: 'Présent', absent: 'Absent', late: 'Retard' }

const JUSTIFICATION_TONES = { pending: 'amber', approved: 'emerald', rejected: 'red' }
const JUSTIFICATION_LABELS = {
  pending: 'En attente',
  approved: 'Validée',
  rejected: 'Rejetée',
}

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function JustifyModal({ absence, onClose }) {
  const queryClient = useQueryClient()
  const existingJustification = absence.justification
  const isResubmit = existingJustification?.status === 'rejected'
  const [reason, setReason] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: async () => {
      // If resubmitting after rejection, wipe the rejected row first so the unique
      // 1:1 absence_id constraint doesn't reject the new POST.
      if (isResubmit) {
        await deleteMyJustification(existingJustification.id)
      }
      return uploadMyJustification(absence.id, { reason, file })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'absences'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'dashboard'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
    },
  })

  function submit(e) {
    e.preventDefault()
    setErrors({})
    if (!file) {
      setErrors({ file: 'Veuillez sélectionner un fichier.' })
      return
    }
    mutation.mutate()
  }

  return (
    <Modal
      open={true}
      onClose={onClose}
      title={isResubmit ? 'Resoumettre la justification' : "Justifier l'absence"}
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="font-medium text-slate-800">
            {absence.course_session?.subject?.name ?? '—'}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {formatDate(absence.course_session?.session_date)}
            {' · '}
            {absence.course_session?.start_time} – {absence.course_session?.end_time}
            {' · '}
            {absence.course_session?.class_group?.name}
          </div>
        </div>

        {isResubmit && (
          <div role="note" className="text-sm bg-amber-50 border border-amber-200 text-amber-900 rounded-md p-3 space-y-1">
            <div className="font-medium">Justification précédente rejetée</div>
            {existingJustification.payload?.validation_note && (
              <div className="text-xs italic">Note de la scolarité : {existingJustification.payload.validation_note}</div>
            )}
            <div className="text-xs">L'ancienne pièce jointe sera remplacée par la nouvelle.</div>
          </div>
        )}

        <Field label="Motif" required hint="Expliquez brièvement la raison de votre absence." error={errors.reason}>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="Ex : grippe, certificat médical en pièce jointe…"
          />
        </Field>

        <Field label="Pièce justificative" required hint="PDF, JPG ou PNG, max 5 Mo." error={errors.file}>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
          />
        </Field>

        {mutation.error && !Object.keys(errors).length && (
          <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            {mutation.error?.response?.data?.message ?? "Échec de l'envoi."}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button variant="success" type="submit" icon={Upload} loading={mutation.isPending}>
            Envoyer
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function MyAbsencesPage() {
  const [page, setPage] = useState(1)
  const [openAbsence, setOpenAbsence] = useState(null)
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'absences', { page }],
    queryFn: () => listMyAbsences({ page, perPage: 15, status: 'absent' }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mes absences" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  const absences = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Mes absences"
        description="Liste de vos absences. Vous pouvez justifier celles qui n'ont pas encore de pièce."
      />

      {isLoading && <LoadingBlock />}
      {error && error.response?.status !== 404 && <ErrorBlock />}

      {!isLoading && !error && absences.length === 0 && (
        <EmptyState
          icon={CalendarX}
          title="Aucune absence enregistrée."
          description="Vos enseignants n'ont relevé aucune absence pour le moment."
        />
      )}

      {!isLoading && !error && absences.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Date</TH>
                <TH>Matière</TH>
                <TH>Groupe</TH>
                <TH>Statut</TH>
                <TH>Justification</TH>
                <TH className="text-right">Actions</TH>
              </TR>
            </THead>
            <TBody>
              {absences.map((a) => {
                const session = a.course_session
                const justification = a.justification
                return (
                  <TR key={a.id}>
                    <TD className="font-medium text-slate-800 whitespace-nowrap">{formatDate(session?.session_date)}</TD>
                    <TD>
                      <div className="font-medium text-slate-800">{session?.subject?.name ?? '—'}</div>
                      {session?.subject?.code && (
                        <div className="text-xs text-slate-500 mt-0.5">
                          <code className="bg-slate-100 px-1 py-0.5 rounded">{session.subject.code}</code>
                        </div>
                      )}
                    </TD>
                    <TD>
                      {session?.class_group?.name ? (
                        <Badge tone="emerald">{session.class_group.name}</Badge>
                      ) : '—'}
                    </TD>
                    <TD>
                      <Badge tone={ABSENCE_TONES[a.status] ?? 'slate'}>
                        {ABSENCE_LABELS[a.status] ?? a.status}
                      </Badge>
                    </TD>
                    <TD>
                      {justification ? (
                        <Badge tone={JUSTIFICATION_TONES[justification.status] ?? 'slate'}>
                          {JUSTIFICATION_LABELS[justification.status] ?? justification.status}
                        </Badge>
                      ) : (
                        <span className="text-xs italic text-slate-400">aucune</span>
                      )}
                    </TD>
                    <TD className="text-right">
                      {!justification && (
                        <button
                          onClick={() => setOpenAbsence(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-brand-800 bg-brand-50 border border-brand-200 hover:bg-brand-100"
                        >
                          <FileText size={14} /> Justifier
                        </button>
                      )}
                      {justification?.status === 'rejected' && (
                        <button
                          onClick={() => setOpenAbsence(a)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100"
                          title="Soumettre une nouvelle justification"
                        >
                          <RefreshCw size={14} /> Resoumettre
                        </button>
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

      {openAbsence && (
        <JustifyModal absence={openAbsence} onClose={() => setOpenAbsence(null)} />
      )}
    </div>
  )
}
