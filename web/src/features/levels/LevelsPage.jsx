import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { listLevels, createLevel, updateLevel, deleteLevel } from './api'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { Field, Input } from '../../ui/Field'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'

const EMPTY = { name: '', rank: '' }

export default function LevelsPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data, isLoading, error } = useQuery({
    queryKey: ['levels', { page }],
    queryFn: () => listLevels({ page }),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['levels'] })

  const createMutation = useMutation({
    mutationFn: createLevel,
    onSuccess: () => { notifySuccess('Niveau créé.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateLevel(id, payload),
    onSuccess: () => { notifySuccess('Niveau mis à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteLevel,
    onSuccess: () => { notifySuccess('Niveau supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(l) { setEditing(l); setForm({ name: l.name, rank: String(l.rank) }); setShowForm(true) }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = { name: form.name, rank: Number(form.rank) }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  async function handleDelete(l) {
    const ok = await confirm({
      title: 'Supprimer ce niveau ?',
      message: `« ${l.name} » sera supprimé.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(l.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const levels = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Niveaux"
        description="Niveaux d'études (L1, L2, L3, M1, M2…)."
        actions={
          isAdmin && !showForm && (
            <Button variant="accent" icon={Plus} onClick={openCreate}>+ Nouveau</Button>
          )
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {isAdmin && showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800">
              {editing ? 'Modifier le niveau' : 'Nouveau niveau'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? 'Modifier le niveau' : 'Nouveau niveau'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nom" required>
                  <Input
                    required
                    placeholder="L1"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Rang" required hint="Ordre d'affichage croissant.">
                  <Input
                    required
                    type="number"
                    min="1"
                    placeholder="1"
                    value={form.rank}
                    onChange={(e) => setForm((f) => ({ ...f, rank: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="accent" loading={isPending}>
                  {isPending ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
                <Button type="button" variant="secondary" onClick={closeForm}>Annuler</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {!isLoading && !error && levels.length === 0 && (
        <EmptyState title="Aucun niveau." description={isAdmin ? 'Ajoutez le premier niveau.' : null} />
      )}

      {!isLoading && !error && levels.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Nom</TH>
                <TH>Rang</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {levels.map((l) => (
                <TR key={l.id}>
                  <TD className="font-medium text-slate-800">{l.name}</TD>
                  <TD><Badge tone="sky">rang {l.rank}</Badge></TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(l)}>Modifier</Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Trash2}
                          onClick={() => handleDelete(l)}
                          loading={deleteMutation.isPending && deleteMutation.variables === l.id}
                          className="text-red-600 hover:bg-red-50"
                        >
                          Supprimer
                        </Button>
                      </div>
                    </TD>
                  )}
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
