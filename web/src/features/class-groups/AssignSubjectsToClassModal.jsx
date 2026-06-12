import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { syncClassGroupSubjects } from './api'
import { listSubjects } from '../subjects/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { LoadingBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

/**
 * Admin-only modal to attach the set of subjects taught to a class group.
 * Sync semantics on the server — empty array clears all assignments.
 */
export default function AssignSubjectsToClassModal({ classGroup, onClose }) {
  const queryClient = useQueryClient()
  const initial = (classGroup.subjects ?? []).map((s) => s.id)
  const [selected, setSelected] = useState(() => new Set(initial))

  const subjectsQ = useQuery({
    queryKey: ['subjects', { perPage: 100 }],
    queryFn: () => listSubjects({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => syncClassGroupSubjects(classGroup.id, [...selected]),
    onSuccess: () => {
      notifySuccess(`Matières mises à jour pour « ${classGroup.name} ».`)
      queryClient.invalidateQueries({ queryKey: ['class-groups'] })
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

  const subjects = subjectsQ.data?.data ?? []

  return (
    <Modal open={true} onClose={onClose} title={`Matières — ${classGroup.name}`} size="lg">
      {subjectsQ.isLoading ? (
        <LoadingBlock />
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); mutation.mutate() }}
          aria-label="Affecter des matières"
          className="space-y-4"
        >
          <p className="text-sm text-slate-600">
            Cochez les matières enseignées à cette classe. La sélection remplace l'ensemble actuel.
          </p>

          {subjects.length === 0 ? (
            <p className="text-sm italic text-slate-500">Aucune matière disponible.</p>
          ) : (
            <ul className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {subjects.map((s) => {
                const checked = selected.has(s.id)
                return (
                  <li key={s.id}>
                    <label className="flex items-center gap-3 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(s.id)}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <span className="flex-1">
                        <span className="font-medium text-slate-800">{s.name}</span>
                        {s.code && <span className="text-xs text-slate-500 ml-2">{s.code}</span>}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="flex justify-between items-center pt-2">
            <span className="text-xs text-slate-500">{selected.size} sélectionnée(s)</span>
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
