import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Save, CheckCircle2, XCircle, Eye, EyeOff, Send, Upload, Download, Printer, FileText, Trash2, AlertTriangle } from 'lucide-react'
import {
  getAssignment,
  bulkGradeAssignment,
  publishAssignment,
  rejectAssignment,
  submitAssignment,
  uploadExamPaper,
  deleteExamPaper,
  markExamPaperPrinted,
  downloadExamPaperFile,
} from './api'
import Modal from '../../ui/Modal'
import { Textarea } from '../../ui/Field'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody } from '../../ui/Card'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

const TYPE_LABELS = {
  devoir: 'Devoir',
  examen: 'Examen',
  controle: 'Contrôle',
  tp: 'TP',
}

const STATUS_LABELS = {
  draft: 'Brouillon',
  submitted: 'À valider par la scolarité',
  published: 'Publié',
}
const STATUS_TONES = {
  draft: 'slate',
  submitted: 'amber',
  published: 'emerald',
}

function formatDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function AssignmentDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  // Local edits override the server-derived defaults. Merging both lets the
  // user freely change values without setState-in-effect cascades.
  const [edits, setEdits] = useState({}) // { studentId: { score?, comment? } }

  const { data, isLoading, error } = useQuery({
    queryKey: ['assignment', id],
    queryFn: () => getAssignment(id),
    retry: false,
  })

  const initialEntries = useMemo(() => {
    const init = {}
    for (const row of data?.roster ?? []) {
      init[row.student.id] = {
        score: row.grade?.score != null ? String(row.grade.score) : '',
        comment: row.grade?.comment ?? '',
      }
    }
    return init
  }, [data])

  const entries = useMemo(() => {
    const merged = { ...initialEntries }
    for (const [studentId, override] of Object.entries(edits)) {
      merged[studentId] = { ...(merged[studentId] ?? { score: '', comment: '' }), ...override }
    }
    return merged
  }, [initialEntries, edits])

  const isAdmin = user?.roles?.includes('admin') ?? false
  const isAgent = user?.roles?.includes('agent') ?? false
  const isTeacher = user?.roles?.includes('teacher') ?? false
  const isStudent = (user?.roles ?? []).includes('student')
  const isStudentView = isStudent && !isAdmin && !isAgent && !isTeacher

  // Authoring rights (saving grades, deleting):
  //   - admin: always.
  //   - teacher: only on their own draft. Locks once submitted/published.
  // Agent never edits — they only publish (handled via canPublish below).
  const isOwnerTeacher = isTeacher && data?.teacher_id === user?.id
  const canEdit = isAdmin || (isOwnerTeacher && data?.status === 'draft')
  const canSubmit = isOwnerTeacher && data?.status === 'draft'
  const canPublish = (isAdmin || isAgent) && (data?.status === 'submitted' || data?.status === 'draft')
  const canReject = (isAdmin || isAgent) && data?.status === 'submitted'
  const canUnpublish = (isAdmin || isAgent) && data?.status === 'published'
  const [rejectOpen, setRejectOpen] = useState(false)

  const bulkMutation = useMutation({
    mutationFn: () => bulkGradeAssignment(id, Object.entries(entries)
      .map(([studentId, v]) => ({
        student_id: Number(studentId),
        score: v.score === '' ? null : Number(v.score),
        comment: v.comment.trim() || null,
      }))
      // Don't send empty rows on first save.
      .filter((e) => e.score !== null || e.comment !== null),
    ),
    onSuccess: () => {
      notifySuccess('Notes enregistrées.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
    onError: (err) => notifyError(err),
  })

  const publishMutation = useMutation({
    mutationFn: ({ unpublish }) => publishAssignment(id, { unpublish }),
    onSuccess: (_, vars) => {
      notifySuccess(vars.unpublish ? 'Devoir dépublié.' : 'Devoir publié — visible par les étudiants.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
    onError: (err) => notifyError(err),
  })

  const submitMutation = useMutation({
    mutationFn: () => submitAssignment(id),
    onSuccess: () => {
      notifySuccess('Devoir soumis à la scolarité.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
    onError: (err) => notifyError(err),
  })

  const rejectMutation = useMutation({
    mutationFn: (note) => rejectAssignment(id, note),
    onSuccess: () => {
      notifySuccess('Devoir refusé. Renvoyé à l\'enseignant.')
      setRejectOpen(false)
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
    onError: (err) => notifyError(err),
  })

  const uploadPaperMutation = useMutation({
    mutationFn: (file) => uploadExamPaper(id, file),
    onSuccess: () => {
      notifySuccess('Sujet envoyé à l\'admin pour impression.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
    },
    onError: (err) => notifyError(err),
  })

  const deletePaperMutation = useMutation({
    mutationFn: () => deleteExamPaper(id),
    onSuccess: () => {
      notifySuccess('Sujet retiré.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
    },
    onError: (err) => notifyError(err),
  })

  const markPrintedMutation = useMutation({
    mutationFn: () => markExamPaperPrinted(id),
    onSuccess: () => {
      notifySuccess('Copies marquées comme prêtes.')
      queryClient.invalidateQueries({ queryKey: ['assignment', id] })
    },
    onError: (err) => notifyError(err),
  })

  if (isLoading) return <div className="p-6 lg:p-8"><LoadingBlock /></div>
  if (error) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl space-y-4">
        <Link to="/assignments" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft size={14} /> Retour aux devoirs
        </Link>
        <ErrorBlock />
      </div>
    )
  }

  const a = data
  const roster = a?.roster ?? []
  const maxScore = Number(a?.max_score ?? 20)

  // Quick stats
  const scored = roster.filter((r) => r.grade?.score != null)
  const avg = scored.length > 0
    ? (scored.reduce((sum, r) => sum + Number(r.grade.score), 0) / scored.length).toFixed(2)
    : null

  return (
    <div className="p-6 lg:p-8 space-y-5 max-w-6xl">
      <Link to="/assignments" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft size={14} /> Retour aux devoirs
      </Link>

      {a.status === 'draft' && a.rejection_note && (
        <div role="alert" className="px-4 py-3 rounded-md bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div className="text-sm">
            <div className="font-semibold">Devoir refusé par la scolarité</div>
            <div className="italic mt-0.5">{a.rejection_note}</div>
            <div className="text-xs text-amber-800 mt-1">Apportez les corrections puis cliquez à nouveau sur « Soumettre à la scolarité ».</div>
          </div>
        </div>
      )}

      <PageHeader
        title={a.title}
        description={`${TYPE_LABELS[a.type] ?? a.type} · ${a.subject?.name ?? ''} · ${a.class_group?.name ?? ''}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <Button
                variant="accent"
                icon={Save}
                loading={bulkMutation.isPending}
                onClick={() => bulkMutation.mutate()}
                disabled={roster.length === 0}
              >
                Enregistrer
              </Button>
            )}
            {canSubmit && (
              <Button
                variant="success"
                icon={Send}
                loading={submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
              >
                Soumettre à la scolarité
              </Button>
            )}
            {canPublish && (
              <Button
                variant="success"
                icon={CheckCircle2}
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate({ unpublish: false })}
              >
                {data?.status === 'submitted' ? 'Accepter et publier' : 'Publier aux étudiants'}
              </Button>
            )}
            {canReject && (
              <Button
                variant="danger"
                icon={XCircle}
                loading={rejectMutation.isPending}
                onClick={() => setRejectOpen(true)}
              >
                Refuser
              </Button>
            )}
            {canUnpublish && (
              <Button
                variant="secondary"
                icon={EyeOff}
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate({ unpublish: true })}
              >
                Dépublier
              </Button>
            )}
          </div>
        }
      />

      <Card>
        <CardBody>
          <div className="flex flex-wrap gap-4 text-sm">
            <div><span className="text-slate-500">Date :</span> <span className="font-medium">{formatDate(a.due_date)}</span></div>
            <div><span className="text-slate-500">Note max :</span> <span className="font-medium">{maxScore}</span></div>
            <div>
              <span className="text-slate-500">Statut :</span>{' '}
              <Badge tone={STATUS_TONES[a.status] ?? 'slate'}>
                {a.status === 'published' && <CheckCircle2 size={12} className="inline mr-1" />}
                {STATUS_LABELS[a.status] ?? a.status}
              </Badge>
            </div>
            {avg && (
              <div className="ml-auto">
                <span className="text-slate-500">Moyenne :</span>{' '}
                <span className="font-semibold text-slate-800">{avg} / {maxScore}</span>
                <span className="text-xs text-slate-400 ml-1">({scored.length} / {roster.length})</span>
              </div>
            )}
          </div>
          {a.description && <p className="text-sm text-slate-600 mt-3 whitespace-pre-line">{a.description}</p>}
        </CardBody>
      </Card>

      <ExamPaperCard
        assignment={a}
        isAdmin={isAdmin}
        isOwnerTeacher={isOwnerTeacher}
        uploadPending={uploadPaperMutation.isPending}
        deletePending={deletePaperMutation.isPending}
        markPrintedPending={markPrintedMutation.isPending}
        onUpload={(file) => uploadPaperMutation.mutate(file)}
        onDelete={() => deletePaperMutation.mutate()}
        onMarkPrinted={() => markPrintedMutation.mutate()}
      />

      {roster.length === 0 ? (
        <EmptyState title="Aucun étudiant" description="Aucun étudiant inscrit dans le groupe de ce devoir." />
      ) : isStudentView ? (
        <StudentOwnGradeView roster={roster} userStudentName={user?.name} maxScore={maxScore} />
      ) : (
        <Card>
          <ul className="divide-y divide-slate-200">
            {roster.map(({ student, grade }) => {
              const e = entries[student.id] ?? { score: '', comment: '' }
              return (
                <li key={student.id} className="px-5 py-3 flex items-center gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-800 truncate">{student.user?.name ?? '—'}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {student.student_number}
                      {grade?.graded_at && (
                        <span className="ml-2 italic text-slate-400">
                          · noté le {new Date(grade.graded_at).toLocaleDateString('fr-FR')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min="0"
                      max={maxScore}
                      step="0.25"
                      value={e.score}
                      onChange={(ev) => setEdits((prev) => ({
                        ...prev,
                        [student.id]: { ...prev[student.id], score: ev.target.value },
                      }))}
                      placeholder="—"
                      readOnly={!canEdit}
                      className={[
                        'w-20 text-center border border-slate-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500',
                        !canEdit && 'bg-slate-50 text-slate-600 cursor-not-allowed',
                      ].filter(Boolean).join(' ')}
                      aria-label={`Note de ${student.user?.name}`}
                    />
                    <span className="text-xs text-slate-400">/ {maxScore}</span>
                    <input
                      type="text"
                      value={e.comment}
                      onChange={(ev) => setEdits((prev) => ({
                        ...prev,
                        [student.id]: { ...prev[student.id], comment: ev.target.value },
                      }))}
                      placeholder="Commentaire (optionnel)"
                      maxLength={1000}
                      readOnly={!canEdit}
                      className={[
                        'w-64 border border-slate-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500',
                        !canEdit && 'bg-slate-50 text-slate-600 cursor-not-allowed',
                      ].filter(Boolean).join(' ')}
                      aria-label={`Commentaire pour ${student.user?.name}`}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {rejectOpen && (
        <RejectModal
          onCancel={() => setRejectOpen(false)}
          onConfirm={(note) => rejectMutation.mutate(note)}
          isPending={rejectMutation.isPending}
        />
      )}
    </div>
  )
}

function RejectModal({ onCancel, onConfirm, isPending }) {
  const [note, setNote] = useState('')
  return (
    <Modal open={true} onClose={onCancel} title="Refuser le devoir" size="lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Le devoir sera renvoyé à l'enseignant en brouillon. Il pourra apporter des
          corrections puis le resoumettre.
        </p>
        <label className="block">
          <span className="block text-sm font-medium text-slate-700 mb-1">
            Motif (facultatif)
          </span>
          <Textarea
            rows={4}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex : barème incohérent, scores supérieurs au max…"
            maxLength={2000}
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onCancel} disabled={isPending}>
            Annuler
          </Button>
          <Button
            variant="danger"
            icon={XCircle}
            loading={isPending}
            onClick={() => onConfirm(note.trim() || null)}
          >
            Confirmer le refus
          </Button>
        </div>
      </div>
    </Modal>
  )
}

function StudentOwnGradeView({ roster, userStudentName, maxScore }) {
  // Find this student's row by user name match (the only field a student gets reliably here).
  const own = roster.find((r) => r.student.user?.name === userStudentName)
  if (!own || !own.grade) {
    return (
      <Card>
        <CardBody>
          <p className="text-sm italic text-slate-500">Aucune note publiée pour vous.</p>
        </CardBody>
      </Card>
    )
  }
  return (
    <Card>
      <CardBody>
        <div className="text-center py-4">
          <div className="text-xs uppercase tracking-wider text-slate-500 mb-1">Votre note</div>
          <div className="text-4xl font-bold text-slate-800">
            {Number(own.grade.score).toFixed(2)}
            <span className="text-lg font-medium text-slate-400 ml-1">/ {maxScore}</span>
          </div>
          {own.grade.comment && (
            <p className="mt-3 text-sm text-slate-600 italic">{own.grade.comment}</p>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

/**
 * Exam-paper card. Visible only on examen + devoir assignments. Renders three states:
 *   - no paper yet → upload box for the owning teacher / admin.
 *   - uploaded but not printed → "À imprimer" pill + admin's "Copies prêtes" button.
 *   - printed → green pill + admin can re-print or remove.
 *
 * Hidden entirely for users who can neither upload nor download (agent, student, other teachers).
 */
function ExamPaperCard({
  assignment, isAdmin, isOwnerTeacher,
  uploadPending, deletePending, markPrintedPending,
  onUpload, onDelete, onMarkPrinted,
}) {
  const allowsExamPaper = assignment.type === 'examen' || assignment.type === 'devoir'
  const canSee = isAdmin || isOwnerTeacher
  if (!allowsExamPaper || !canSee) return null

  const has = assignment.has_exam_paper
  const printed = assignment.exam_paper_printed_at !== null
  const canUploadOrReplace = isAdmin || isOwnerTeacher
  const canDelete = isAdmin || (isOwnerTeacher && !printed)
  const canMarkPrinted = isAdmin && has && !printed

  function onPick(e) {
    const file = e.target.files?.[0]
    if (file) onUpload(file)
    e.target.value = ''
  }

  return (
    <Card>
      <CardBody>
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <FileText size={16} className="text-slate-500" />
          <h3 className="font-semibold text-slate-800">Sujet d'examen (PDF)</h3>
          {has && (
            <Badge tone={printed ? 'emerald' : 'amber'}>
              {printed ? 'Copies prêtes' : 'À imprimer'}
            </Badge>
          )}
        </div>

        {!has && (
          <div className="text-sm text-slate-600 space-y-3">
            <p>
              {isOwnerTeacher
                ? "Téléversez le PDF du sujet — il sera envoyé à l'admin pour impression et distribution aux étudiants."
                : "Aucun sujet n'a encore été téléversé pour ce devoir."}
            </p>
            {canUploadOrReplace && (
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-white bg-brand-600 hover:bg-brand-700 cursor-pointer">
                <Upload size={14} />
                {uploadPending ? 'Envoi en cours…' : 'Téléverser le PDF du sujet'}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={onPick}
                  className="hidden"
                  disabled={uploadPending}
                />
              </label>
            )}
          </div>
        )}

        {has && (
          <div className="text-sm text-slate-700 space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200">
                <FileText size={14} className="text-slate-500" />
                {assignment.exam_paper_original_filename ?? 'sujet.pdf'}
              </span>
              {assignment.exam_paper_uploaded_at && (
                <span className="text-xs text-slate-500">
                  Envoyé le {new Date(assignment.exam_paper_uploaded_at).toLocaleString('fr-FR', {
                    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
              )}
              {assignment.exam_paper_printed_at && (
                <span className="text-xs text-emerald-700">
                  · Imprimé le {new Date(assignment.exam_paper_printed_at).toLocaleString('fr-FR', {
                    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => downloadExamPaperFile(assignment.id, assignment.exam_paper_original_filename ?? 'sujet.pdf')
                  .catch(() => notifyError('Échec du téléchargement.'))}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg font-medium px-4 py-2 text-sm bg-gradient-to-br from-brand-600 to-brand-600 text-white hover:shadow-md hover:shadow-brand-900/20"
              >
                <Download size={14} /> Télécharger le PDF
              </button>
              {canMarkPrinted && (
                <Button variant="success" icon={Printer} loading={markPrintedPending} onClick={onMarkPrinted}>
                  Marquer copies prêtes
                </Button>
              )}
              {canUploadOrReplace && (
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200 cursor-pointer">
                  <Upload size={14} />
                  {uploadPending ? 'Remplacement…' : 'Remplacer le PDF'}
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={onPick}
                    className="hidden"
                    disabled={uploadPending}
                  />
                </label>
              )}
              {canDelete && (
                <Button
                  variant="ghost"
                  icon={Trash2}
                  loading={deletePending}
                  onClick={onDelete}
                  className="text-red-600 hover:bg-red-50"
                >
                  Retirer le sujet
                </Button>
              )}
            </div>
          </div>
        )}
      </CardBody>
    </Card>
  )
}
