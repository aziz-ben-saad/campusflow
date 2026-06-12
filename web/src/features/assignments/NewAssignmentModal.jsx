import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, Upload } from 'lucide-react'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Input, Select, Textarea } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { listSubjects } from '../subjects/api'
import { listClassGroups } from '../class-groups/api'
import { listTeachers } from '../teachers/api'
import { getMyTeacher } from '../me/teacherApi'
import { useAuth } from '../auth/AuthProvider'
import { createAssignment, uploadExamPaper } from './api'

const TYPES = [
  { value: 'devoir', label: 'Devoir' },
  { value: 'examen', label: 'Examen' },
  { value: 'controle', label: 'Contrôle' },
  { value: 'tp', label: 'TP' },
]

export default function NewAssignmentModal({ onClose }) {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isAdmin = roles.includes('admin')
  // For a teacher caller, the backend auto-fills teacher_id with their own id
  // (see StoreAssignmentRequest::prepareForValidation). Hiding the field also
  // avoids the 403 we'd get fetching /api/teachers (admin-only route).
  const isTeacherOnly = roles.includes('teacher') && !isAdmin

  const [form, setForm] = useState({
    subject_id: '',
    class_group_id: '',
    teacher_id: '',
    title: '',
    type: 'controle',
    max_score: '20',
    due_date: '',
    description: '',
  })
  const [pdfFile, setPdfFile] = useState(null)
  const [errors, setErrors] = useState({})

  // PDF upload only allowed for examens + devoirs (matches the backend whitelist).
  const allowsPdf = form.type === 'examen' || form.type === 'devoir'

  // Two parallel data sources, gated by role:
  //   - teacher: GET /me/teacher → only the subjects/classes they're attached to
  //     (subject_teacher pivot ∩ class_group_subject pivot).
  //   - admin: full lists from /api/subjects + /api/class-groups + /api/teachers.
  const subjectsQuery = useQuery({
    queryKey: ['subjects', { perPage: 100 }],
    queryFn: () => listSubjects({ perPage: 100 }),
    enabled: !isTeacherOnly,
  })
  const groupsQuery = useQuery({
    queryKey: ['class-groups', { perPage: 100 }],
    queryFn: () => listClassGroups({ perPage: 100 }),
    enabled: !isTeacherOnly,
  })
  const teachersQuery = useQuery({
    queryKey: ['teachers', { perPage: 100 }],
    queryFn: () => listTeachers({ perPage: 100 }),
    enabled: !isTeacherOnly,
  })
  const myTeacherQuery = useQuery({
    queryKey: ['me', 'teacher'],
    queryFn: getMyTeacher,
    enabled: isTeacherOnly,
  })

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...form,
        subject_id: Number(form.subject_id),
        class_group_id: Number(form.class_group_id),
        max_score: Number(form.max_score),
        due_date: form.due_date || null,
        description: form.description.trim() || null,
      }
      // Teacher caller: omit teacher_id — backend forces it to auth->id.
      // Admin: send the chosen teacher.
      if (!isTeacherOnly) payload.teacher_id = Number(form.teacher_id)
      const created = await createAssignment(payload)
      // Chain the PDF upload only for examen/devoir + when a file was picked.
      // The assignment has been persisted by this point — surface the upload
      // error specifically rather than rolling back.
      if (pdfFile && (form.type === 'examen' || form.type === 'devoir')) {
        try {
          await uploadExamPaper(created.id, pdfFile)
        } catch (err) {
          throw Object.assign(new Error('upload-failed'), { uploadError: err, assignmentId: created.id })
        }
      }
      return created
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.uploadError?.response?.data?.errors
        ?? err?.response?.data?.errors
        ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
    },
  })

  function submit(e) {
    e.preventDefault()
    setErrors({})
    mutation.mutate()
  }

  // For pure teachers, swap in the scoped lists from /me/teacher; for everyone
  // else, use the full lists.
  const subjects = isTeacherOnly
    ? (myTeacherQuery.data?.subjects ?? [])
    : (subjectsQuery.data?.data ?? [])
  const groups = isTeacherOnly
    ? (myTeacherQuery.data?.teaching_in_classes ?? [])
    : (groupsQuery.data?.data ?? [])
  const teachers = teachersQuery.data?.data ?? []

  // Subject input shows the typed text; subject_id is resolved by matching
  // against the loaded subjects (name, "name (code)", or code itself).
  // Free-text that doesn't match any known subject leaves subject_id empty,
  // which the required attribute / backend will then reject.
  const [subjectText, setSubjectText] = useState('')
  function onSubjectChange(text) {
    setSubjectText(text)
    const norm = text.trim().toLowerCase()
    const match = subjects.find((s) => {
      const candidates = [s.name, s.code, `${s.name} (${s.code ?? ''})`].filter(Boolean)
      return candidates.some((c) => c.toLowerCase() === norm)
    })
    setForm((f) => ({ ...f, subject_id: match ? String(match.id) : '' }))
  }

  // For a teacher with only one subject assigned, pre-fill the matière field
  // with that subject — they don't need to type or pick anything. With multiple
  // subjects we leave it blank so they can type to choose.
  useEffect(() => {
    if (!isTeacherOnly || subjects.length !== 1 || subjectText) return
    const s = subjects[0]
    const label = s.code ? `${s.name} (${s.code})` : s.name
    setSubjectText(label)
    setForm((f) => ({ ...f, subject_id: String(s.id) }))
  }, [isTeacherOnly, subjects, subjectText])

  // Same idea for the class group: a single teaching class auto-fills.
  useEffect(() => {
    if (!isTeacherOnly || groups.length !== 1 || form.class_group_id) return
    setForm((f) => ({ ...f, class_group_id: String(groups[0].id) }))
  }, [isTeacherOnly, groups, form.class_group_id])
  const isLoadingRefs = isTeacherOnly
    ? myTeacherQuery.isLoading
    : (subjectsQuery.isLoading || groupsQuery.isLoading || teachersQuery.isLoading)

  return (
    <Modal open={true} onClose={onClose} title="Nouveau devoir" size="lg">
      {isLoadingRefs ? (
        <LoadingBlock />
      ) : (
        <form onSubmit={submit} aria-label="Nouveau devoir" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field
              label="Matière"
              required
              error={errors.subject_id}
              hint={
                isTeacherOnly && subjects.length === 1
                  ? 'Matière qui vous est affectée.'
                  : (subjectText && !form.subject_id)
                    ? 'Choisissez une matière dans la liste de suggestions.'
                    : null
              }
            >
              <Input
                required
                list="new-assignment-subjects"
                placeholder={
                  isTeacherOnly && subjects.length === 0
                    ? "Aucune matière ne vous est affectée."
                    : "Tapez le nom de la matière…"
                }
                value={subjectText}
                onChange={(e) => onSubjectChange(e.target.value)}
                autoComplete="off"
                // Single-subject teachers see their assigned matière as read-only
                // text — no need to choose or retype.
                readOnly={isTeacherOnly && subjects.length === 1}
              />
              <datalist id="new-assignment-subjects">
                {subjects.map((s) => (
                  <option key={s.id} value={s.code ? `${s.name} (${s.code})` : s.name} />
                ))}
              </datalist>
            </Field>

            <Field label="Groupe" required error={errors.class_group_id}>
              <Select
                required
                value={form.class_group_id}
                onChange={(e) => setForm((f) => ({ ...f, class_group_id: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          {isTeacherOnly ? (
            <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded px-3 py-2">
              Vous êtes l'enseignant attribué à ce devoir.
            </div>
          ) : (
            <Field label="Enseignant" required error={errors.teacher_id}>
              <Select
                required
                value={form.teacher_id}
                onChange={(e) => setForm((f) => ({ ...f, teacher_id: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Titre" required error={errors.title}>
            <Input
              required
              maxLength={200}
              placeholder="Ex : Contrôle Chapitre 1"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Type" required error={errors.type}>
              <Select
                required
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              >
                {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
            </Field>

            <Field label="Note max" required error={errors.max_score}>
              <Input
                required
                type="number"
                min="0.25"
                max="999.99"
                step="0.25"
                value={form.max_score}
                onChange={(e) => setForm((f) => ({ ...f, max_score: e.target.value }))}
              />
            </Field>

            <Field label="Date" error={errors.due_date}>
              <Input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </Field>
          </div>

          <Field label="Description" error={errors.description} hint="Optionnel.">
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Consignes ou résumé du sujet…"
            />
          </Field>

          <Field
            label="Sujet (PDF)"
            error={errors.file}
            hint={
              allowsPdf
                ? "Optionnel. Sera envoyé à l'admin pour impression et distribution aux étudiants."
                : "Disponible uniquement pour les types « Examen » et « Devoir »."
            }
          >
            <div className="flex items-center gap-3">
              <label
                className={[
                  'inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium border',
                  allowsPdf
                    ? 'text-slate-700 bg-slate-100 border-slate-200 hover:bg-slate-200 cursor-pointer'
                    : 'text-slate-400 bg-slate-50 border-slate-200 cursor-not-allowed',
                ].join(' ')}
              >
                <Upload size={14} />
                {pdfFile ? 'Changer de fichier' : 'Porter un PDF'}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                  disabled={!allowsPdf}
                />
              </label>
              {pdfFile && (
                <span className="text-xs text-slate-600 truncate">{pdfFile.name}</span>
              )}
              {pdfFile && (
                <button
                  type="button"
                  onClick={() => setPdfFile(null)}
                  className="text-xs text-slate-500 hover:text-red-600"
                >
                  Retirer
                </button>
              )}
            </div>
          </Field>

          {mutation.error && Object.keys(errors).length === 0 && (
            <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
              {mutation.error?.response?.data?.message ?? 'Échec de la création.'}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
              Annuler
            </Button>
            <Button variant="success" type="submit" icon={Save} loading={mutation.isPending}>
              Créer
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
