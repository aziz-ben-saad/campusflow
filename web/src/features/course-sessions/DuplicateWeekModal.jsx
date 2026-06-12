import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { duplicateWeek } from './api'
import { listClassGroups } from '../class-groups/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Input, Select } from '../../ui/Field'
import { notifySuccess, notifyError } from '../../ui/toast'

/** Returns the ISO Monday string (YYYY-MM-DD) for the current week. */
function defaultMonday() {
  const d = new Date()
  const dow = d.getDay() // 0=Sun..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow
  d.setDate(d.getDate() + diff)
  return d.toISOString().slice(0, 10)
}

/**
 * Admin-only modal: duplicate every session of a Monday-aligned source week
 * onto each Monday in [target_start, target_end]. Idempotent server-side.
 */
export default function DuplicateWeekModal({ onClose }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    sourceWeekStart: defaultMonday(),
    targetWeeksStart: '',
    targetWeeksEnd: '',
    classGroupId: '',
  })
  const [errors, setErrors] = useState({})

  const groupsQ = useQuery({
    queryKey: ['class-groups', { perPage: 100, all: true }],
    queryFn: () => listClassGroups({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => duplicateWeek({
      sourceWeekStart: form.sourceWeekStart,
      targetWeeksStart: form.targetWeeksStart,
      targetWeeksEnd: form.targetWeeksEnd,
      classGroupId: form.classGroupId ? Number(form.classGroupId) : undefined,
    }),
    onSuccess: (res) => {
      notifySuccess(`${res.created} séance(s) créée(s), ${res.skipped} déjà existante(s).`)
      queryClient.invalidateQueries({ queryKey: ['course-sessions'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => {
        const key = k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
        flat[key] = Array.isArray(v) ? v[0] : v
      })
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
    <Modal open={true} onClose={onClose} title="Dupliquer une semaine" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Toutes les séances du <strong>lundi source</strong> au dimanche suivant seront copiées sur chaque lundi de la plage cible. Les créneaux déjà occupés ne sont pas écrasés.
        </p>

        <Field label="Semaine source (lundi)" required error={errors.sourceWeekStart}>
          <Input
            type="date"
            value={form.sourceWeekStart}
            onChange={(e) => setForm({ ...form, sourceWeekStart: e.target.value })}
          />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Premier lundi cible" required error={errors.targetWeeksStart}>
            <Input
              type="date"
              value={form.targetWeeksStart}
              onChange={(e) => setForm({ ...form, targetWeeksStart: e.target.value })}
            />
          </Field>
          <Field label="Dernier lundi cible" required error={errors.targetWeeksEnd}>
            <Input
              type="date"
              value={form.targetWeeksEnd}
              onChange={(e) => setForm({ ...form, targetWeeksEnd: e.target.value })}
            />
          </Field>
        </div>

        <Field label="Groupe (optionnel)" hint="Filtrer la duplication à un seul groupe." error={errors.classGroupId}>
          <Select
            value={form.classGroupId}
            onChange={(e) => setForm({ ...form, classGroupId: e.target.value })}
            disabled={groupsQ.isLoading}
          >
            <option value="">Tous les groupes</option>
            {(groupsQ.data?.data ?? []).map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </Select>
        </Field>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button variant="primary" type="submit" loading={mutation.isPending}>
            Dupliquer
          </Button>
        </div>
      </form>
    </Modal>
  )
}
