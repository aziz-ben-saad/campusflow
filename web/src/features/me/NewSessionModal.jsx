import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus } from 'lucide-react'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Input, Select } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { listSubjects } from '../subjects/api'
import { listClassGroups } from '../class-groups/api'
import { createCourseSession } from '../course-sessions/api'

const TODAY = new Date().toISOString().split('T')[0]

const EMPTY = {
  subject_id: '',
  class_group_id: '',
  session_date: TODAY,
  start_time: '',
  end_time: '',
  room: '',
}

export default function NewSessionModal({ open, onClose }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})

  const subjectsQuery = useQuery({
    queryKey: ['subjects', { perPage: 100 }],
    queryFn: () => listSubjects({ perPage: 100 }),
    enabled: open,
  })
  const groupsQuery = useQuery({
    queryKey: ['class-groups', { perPage: 100 }],
    queryFn: () => listClassGroups({ perPage: 100 }),
    enabled: open,
  })

  const mutation = useMutation({
    mutationFn: () => createCourseSession({
      ...form,
      subject_id: Number(form.subject_id),
      class_group_id: Number(form.class_group_id),
      room: form.room.trim() || null,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me', 'sessions'] })
      queryClient.invalidateQueries({ queryKey: ['course-sessions'] })
      setForm(EMPTY)
      setErrors({})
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
    mutation.mutate()
  }

  const isLoadingRefs = subjectsQuery.isLoading || groupsQuery.isLoading
  const subjects = subjectsQuery.data?.data ?? []
  const groups = groupsQuery.data?.data ?? []

  return (
    <Modal open={open} onClose={onClose} title="Nouvelle séance" size="lg">
      {isLoadingRefs ? (
        <LoadingBlock />
      ) : (
        <form onSubmit={submit} aria-label="Créer une nouvelle séance" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Matière" required error={errors.subject_id}>
              <Select
                required
                value={form.subject_id}
                onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{s.code ? ` (${s.code})` : ''}
                  </option>
                ))}
              </Select>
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

            <Field label="Date" required error={errors.session_date} hint="Aujourd'hui ou ultérieure.">
              <Input
                required
                type="date"
                min={TODAY}
                value={form.session_date}
                onChange={(e) => setForm((f) => ({ ...f, session_date: e.target.value }))}
              />
            </Field>

            <Field label="Salle" hint="Optionnel" error={errors.room}>
              <Input
                placeholder="Ex : B22"
                value={form.room}
                onChange={(e) => setForm((f) => ({ ...f, room: e.target.value }))}
              />
            </Field>

            <Field label="Heure début" required error={errors.start_time}>
              <Input
                required
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
              />
            </Field>

            <Field label="Heure fin" required error={errors.end_time}>
              <Input
                required
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
              />
            </Field>
          </div>

          {mutation.error && Object.keys(errors).length === 0 && (
            <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
              {mutation.error?.response?.data?.message ?? 'Échec de la création.'}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
              Annuler
            </Button>
            <Button variant="success" type="submit" icon={CalendarPlus} loading={mutation.isPending}>
              Créer la séance
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
