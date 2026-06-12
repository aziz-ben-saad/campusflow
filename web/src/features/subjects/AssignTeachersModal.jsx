import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { syncSubjectTeachers } from './api'
import { listTeachers } from '../teachers/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { LoadingBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

/**
 * Admin-only modal to attach the set of teachers responsible for a subject.
 * Sync semantics on the server — empty array clears all assignments.
 */
export default function AssignTeachersModal({ subject, onClose }) {
  const queryClient = useQueryClient()
  const initial = (subject.teachers ?? []).map((t) => t.id)
  const [selected, setSelected] = useState(() => new Set(initial))

  const teachersQ = useQuery({
    queryKey: ['teachers', { perPage: 100 }],
    queryFn: () => listTeachers({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => syncSubjectTeachers(subject.id, [...selected]),
    onSuccess: () => {
      notifySuccess(`Enseignants enregistrés pour « ${subject.name} ».`)
      queryClient.invalidateQueries({ queryKey: ['subjects'] })
      onClose()
    },
    onError: (err) => notifyError(err),
  })

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const teachers = teachersQ.data?.data ?? []

  return (
    <Modal open={true} onClose={onClose} title={`Affecter des enseignants — ${subject.name}`} size="lg">
      {teachersQ.isLoading ? (
        <LoadingBlock />
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); mutation.mutate() }}
          className="space-y-4"
          aria-label="Affecter des enseignants"
        >
          <p className="text-sm text-slate-600">
            Cochez les enseignants responsables. La liste remplace celle déjà associée à la matière.
          </p>

          {teachers.length === 0 ? (
            <p className="text-sm italic text-slate-500">Aucun enseignant disponible.</p>
          ) : (
            <ul className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {teachers.map((t) => {
                const checked = selected.has(t.id)
                return (
                  <li key={t.id}>
                    <label className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(t.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="flex-1">
                        <span className="font-medium text-slate-800">{t.name}</span>
                        {t.email && <span className="text-xs text-slate-500 ml-2">{t.email}</span>}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="flex justify-between items-center pt-2">
            <span className="text-xs text-slate-500">{selected.size} sélectionné(s)</span>
            <div className="flex gap-2">
              <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
                Annuler
              </Button>
              <Button variant="primary" type="submit" loading={mutation.isPending}>
                Enregistrer
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}
