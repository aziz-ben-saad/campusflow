import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CalendarClock, Plus, Edit2, Trash2, CopyPlus, History } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import {
  listCourseSessions, createCourseSession, updateCourseSession, deleteCourseSession,
} from './api'
import { listSubjects } from '../subjects/api'
import { listTeachers } from '../teachers/api'
import { listClassGroups } from '../class-groups/api'
import { KindBadge, KIND_OPTIONS } from './kind'
import PageHeader from '../../ui/PageHeader'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { Field, Input, Select } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'
import DuplicateWeekModal from './DuplicateWeekModal'
import SessionAuditLogModal from './SessionAuditLogModal'

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

function emptyForm() {
  return {
    subject_id: '',
    teacher_id: '',
    class_group_id: '',
    kind: 'course',
    session_date: '',
    start_time: '',
    end_time: '',
    room: '',
  }
}

function CourseSessionFormModal({ session, onClose }) {
  const queryClient = useQueryClient()
  const isEdit = Boolean(session?.id)
  const [form, setForm] = useState(() => {
    if (!session) return emptyForm()
    return {
      subject_id: session.subject_id ?? session.subject?.id ?? '',
      teacher_id: session.teacher_id ?? session.teacher?.id ?? '',
      class_group_id: session.class_group_id ?? session.class_group?.id ?? '',
      kind: session.kind ?? 'course',
      session_date: session.session_date ?? '',
      start_time: session.start_time ?? '',
      end_time: session.end_time ?? '',
      room: session.room ?? '',
    }
  })
  const [errors, setErrors] = useState({})

  const subjectsQ = useQuery({
    queryKey: ['subjects', { perPage: 100, all: true }],
    queryFn: () => listSubjects({ perPage: 100 }),
  })
  const teachersQ = useQuery({
    queryKey: ['teachers', { perPage: 100, all: true }],
    queryFn: () => listTeachers({ perPage: 100 }),
  })
  const groupsQ = useQuery({
    queryKey: ['class-groups', { perPage: 100, all: true }],
    queryFn: () => listClassGroups({ perPage: 100 }),
  })

  // When a class is selected, restrict the subject dropdown to that class's
  // taught subjects (M:N pivot eager-loaded on /api/class-groups). When no
  // class is selected, show all subjects.
  const subjectChoices = useMemo(() => {
    const all = subjectsQ.data?.data ?? []
    if (!form.class_group_id) return all
    const group = (groupsQ.data?.data ?? []).find((g) => String(g.id) === String(form.class_group_id))
    if (!group || !Array.isArray(group.subjects) || group.subjects.length === 0) return all
    const allowed = new Set(group.subjects.map((s) => s.id))
    return all.filter((s) => allowed.has(s.id))
  }, [form.class_group_id, subjectsQ.data, groupsQ.data])

  // When a subject is selected, restrict teachers to those who teach it
  // (via subject_teacher M:N, eager-loaded on /api/subjects). When no subject
  // is selected or the subject has no assigned teachers yet, show all teachers.
  const teacherChoices = useMemo(() => {
    const all = teachersQ.data?.data ?? []
    if (!form.subject_id) return all
    const subject = (subjectsQ.data?.data ?? []).find((s) => String(s.id) === String(form.subject_id))
    if (!subject || !Array.isArray(subject.teachers) || subject.teachers.length === 0) return all
    const allowed = new Set(subject.teachers.map((t) => t.id))
    return all.filter((t) => allowed.has(t.id))
  }, [form.subject_id, teachersQ.data, subjectsQ.data])

  function handleClassGroupChange(e) {
    const newId = e.target.value
    // Reset subject if it's no longer valid for the new class.
    setForm((prev) => {
      const next = { ...prev, class_group_id: newId }
      if (!newId) return next
      const group = (groupsQ.data?.data ?? []).find((g) => String(g.id) === String(newId))
      if (group?.subjects && group.subjects.length > 0) {
        const allowed = new Set(group.subjects.map((s) => s.id))
        if (prev.subject_id && !allowed.has(Number(prev.subject_id))) {
          next.subject_id = ''
        }
      }
      return next
    })
  }

  function handleSubjectChange(e) {
    const newId = e.target.value
    setForm((prev) => {
      const next = { ...prev, subject_id: newId }
      if (!newId) return next
      const subject = (subjectsQ.data?.data ?? []).find((s) => String(s.id) === String(newId))
      const teachers = subject?.teachers ?? []
      if (teachers.length > 0) {
        const allowed = new Set(teachers.map((t) => t.id))
        // Reset teacher if it's no longer valid for the new subject.
        if (prev.teacher_id && !allowed.has(Number(prev.teacher_id))) {
          next.teacher_id = ''
        }
        // Auto-fill when the matière has exactly one assigned teacher.
        if (teachers.length === 1) {
          next.teacher_id = String(teachers[0].id)
        }
      }
      return next
    })
  }

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        subject_id: Number(form.subject_id),
        teacher_id: Number(form.teacher_id),
        class_group_id: Number(form.class_group_id),
        kind: form.kind,
        session_date: form.session_date,
        start_time: form.start_time,
        end_time: form.end_time,
        room: form.room || null,
      }
      return isEdit ? updateCourseSession(session.id, payload) : createCourseSession(payload)
    },
    onSuccess: () => {
      notifySuccess(isEdit ? 'Séance mise à jour.' : 'Séance créée.')
      queryClient.invalidateQueries({ queryKey: ['course-sessions'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
      if (Object.keys(flat).length === 0) notifyError(err)
    },
  })

  function submit(e) {
    e.preventDefault()
    setErrors({})
    mutation.mutate()
  }

  return (
    <Modal open={true} onClose={onClose} title={isEdit ? 'Modifier la séance' : 'Nouvelle séance'} size="xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field
            label="Matière"
            required
            error={errors.subject_id}
            hint={form.class_group_id ? 'Limitée aux matières affectées à la classe.' : undefined}
          >
            <Select
              value={form.subject_id}
              onChange={handleSubjectChange}
              disabled={subjectsQ.isLoading}
            >
              <option value="">— Sélectionner —</option>
              {subjectChoices.map((s) => (
                <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
              ))}
            </Select>
          </Field>

          <Field label="Type" required error={errors.kind}>
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              {KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </Select>
          </Field>

          <Field
            label="Enseignant"
            required
            error={errors.teacher_id}
            hint={form.subject_id ? 'Limité aux enseignants affectés à la matière.' : undefined}
          >
            <Select
              value={form.teacher_id}
              onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
              disabled={teachersQ.isLoading}
            >
              <option value="">— Sélectionner —</option>
              {teacherChoices.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
          </Field>

          <Field label="Classe" required error={errors.class_group_id}>
            <Select
              value={form.class_group_id}
              onChange={handleClassGroupChange}
              disabled={groupsQ.isLoading}
            >
              <option value="">— Sélectionner —</option>
              {(groupsQ.data?.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </Select>
          </Field>

          <Field label="Date" required error={errors.session_date}>
            <Input
              type="date"
              value={form.session_date}
              onChange={(e) => setForm({ ...form, session_date: e.target.value })}
            />
          </Field>

          <Field label="Salle" hint="Optionnel." error={errors.room}>
            <Input
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              maxLength={50}
              placeholder="Ex : Salle A12"
            />
          </Field>

          <Field label="Début" required error={errors.start_time}>
            <Input
              type="time"
              value={form.start_time}
              onChange={(e) => setForm({ ...form, start_time: e.target.value })}
            />
          </Field>

          <Field label="Fin" required error={errors.end_time}>
            <Input
              type="time"
              value={form.end_time}
              onChange={(e) => setForm({ ...form, end_time: e.target.value })}
            />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button variant="primary" type="submit" loading={mutation.isPending}>
            {isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default function CourseSessionsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isAdmin = roles.includes('admin')

  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [duplicating, setDuplicating] = useState(false)
  const [historyOf, setHistoryOf] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['course-sessions', { page }],
    queryFn: () => listCourseSessions({ page, perPage: 15 }),
    placeholderData: keepPreviousData,
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteCourseSession(id),
    onSuccess: () => {
      notifySuccess('Séance supprimée.')
      queryClient.invalidateQueries({ queryKey: ['course-sessions'] })
    },
    onError: (err) => notifyError(err),
  })

  async function handleDelete(s) {
    const ok = await confirm({
      title: 'Supprimer cette séance ?',
      message: `« ${s.subject?.name ?? 'Séance'} » du ${formatDate(s.session_date)} (${s.start_time} – ${s.end_time}) sera supprimée. Les pointages associés seront perdus.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(s.id)
  }

  const sessions = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Séances"
        description={isAdmin
          ? 'Planifiez les séances de cours, TD, TP et examens.'
          : 'Planning des séances de cours par groupe et par enseignant.'}
        actions={isAdmin ? (
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={CopyPlus} onClick={() => setDuplicating(true)}>
              Dupliquer une semaine
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
              Nouvelle séance
            </Button>
          </div>
        ) : null}
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && sessions.length === 0 && (
        <EmptyState
          icon={CalendarClock}
          title="Aucune séance."
          description="Aucune séance de cours n'a encore été planifiée."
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
                <TH>Enseignant</TH>
                <TH>Groupe</TH>
                <TH>Salle</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {sessions.map((s) => (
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
                  <TD>{s.teacher?.name ?? '—'}</TD>
                  <TD>{s.class_group?.name ? <Badge tone="emerald">{s.class_group.name}</Badge> : '—'}</TD>
                  <TD className="text-slate-500">{s.room ?? '—'}</TD>
                  {isAdmin && (
                    <TD className="text-right whitespace-nowrap">
                      <button
                        onClick={() => setHistoryOf(s)}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                        aria-label={`Historique de la séance du ${formatDate(s.session_date)}`}
                        title="Historique"
                      >
                        <History size={16} />
                      </button>
                      <button
                        onClick={() => setEditing(s)}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                        aria-label={`Modifier la séance du ${formatDate(s.session_date)}`}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(s)}
                        className="p-1.5 rounded text-red-600 hover:bg-red-50"
                        aria-label={`Supprimer la séance du ${formatDate(s.session_date)}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </TD>
                  )}
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

      {editing && (
        <CourseSessionFormModal
          session={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {duplicating && (
        <DuplicateWeekModal onClose={() => setDuplicating(false)} />
      )}
      {historyOf && (
        <SessionAuditLogModal session={historyOf} onClose={() => setHistoryOf(null)} />
      )}
    </div>
  )
}
