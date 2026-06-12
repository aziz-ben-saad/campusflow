import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { setSpecialtyHeadTeacher } from './api'
import { listTeachers } from '../teachers/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Select } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

/**
 * Admin-only modal: pick the responsable enseignant of a specialty (1:1).
 * Selecting "— Aucun —" clears the assignment via teacher_id: null.
 */
export default function AssignHeadTeacherModal({ specialty, onClose }) {
  const queryClient = useQueryClient()
  const [teacherId, setTeacherId] = useState(
    specialty.head_teacher_id ? String(specialty.head_teacher_id) : '',
  )

  const teachersQ = useQuery({
    queryKey: ['teachers', { perPage: 100 }],
    queryFn: () => listTeachers({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => setSpecialtyHeadTeacher(
      specialty.id,
      teacherId === '' ? null : Number(teacherId),
    ),
    onSuccess: () => {
      notifySuccess(`Responsable de « ${specialty.name} » mis à jour.`)
      queryClient.invalidateQueries({ queryKey: ['specialties'] })
      onClose()
    },
    onError: (err) => notifyError(err),
  })

  const teachers = teachersQ.data?.data ?? []

  return (
    <Modal open={true} onClose={onClose} title={`Responsable — ${specialty.name}`} size="md">
      {teachersQ.isLoading ? (
        <LoadingBlock />
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); mutation.mutate() }}
          aria-label="Affecter un enseignant responsable"
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            Choisissez l'enseignant responsable de la spécialité, ou « Aucun » pour libérer le poste.
          </p>

          <Field label="Enseignant responsable">
            <Select value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
              <option value="">— Aucun —</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
              Annuler
            </Button>
            <Button variant="primary" type="submit" loading={mutation.isPending}>
              Enregistrer
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
