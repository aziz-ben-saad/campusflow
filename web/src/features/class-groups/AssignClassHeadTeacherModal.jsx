import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { setClassGroupHeadTeacher } from './api'
import { listTeachers } from '../teachers/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Select } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

/**
 * Admin-only modal: pick the titulaire enseignant of a class group (1:1).
 * "— Aucun —" clears the assignment via teacher_id: null.
 */
export default function AssignClassHeadTeacherModal({ classGroup, onClose }) {
  const queryClient = useQueryClient()
  const [teacherId, setTeacherId] = useState(
    classGroup.head_teacher_id ? String(classGroup.head_teacher_id) : '',
  )

  const teachersQ = useQuery({
    queryKey: ['teachers', { perPage: 100 }],
    queryFn: () => listTeachers({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => setClassGroupHeadTeacher(
      classGroup.id,
      teacherId === '' ? null : Number(teacherId),
    ),
    onSuccess: () => {
      notifySuccess(`Titulaire de « ${classGroup.name} » mis à jour.`)
      queryClient.invalidateQueries({ queryKey: ['class-groups'] })
      onClose()
    },
    onError: (err) => notifyError(err),
  })

  const teachers = teachersQ.data?.data ?? []

  return (
    <Modal open={true} onClose={onClose} title={`Titulaire — ${classGroup.name}`} size="md">
      {teachersQ.isLoading ? (
        <LoadingBlock />
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); mutation.mutate() }}
          aria-label="Affecter un titulaire de classe"
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            Choisissez l'enseignant titulaire de la classe, ou « Aucun » pour libérer le poste.
          </p>

          <Field label="Enseignant titulaire">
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
