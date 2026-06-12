import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { listDepartments, createDepartment, updateDepartment, deleteDepartment } from './api'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { Field, Input } from '../../ui/Field'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'

const EMPTY = { name: '', code: '', description: '' }

export default function DepartmentsPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data, isLoading, error } = useQuery({
    queryKey: ['departments', { page }],
    queryFn: () => listDepartments({ page }),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['departments'] })

  const createMutation = useMutation({
    mutationFn: createDepartment,
    onSuccess: () => { notifySuccess('Département créé.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateDepartment(id, payload),
    onSuccess: () => { notifySuccess('Département mis à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteDepartment,
    onSuccess: () => { notifySuccess('Département supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(d) {
    setEditing(d)
    setForm({ name: d.name, code: d.code, description: d.description ?? '' })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    if (editing) updateMutation.mutate({ id: editing.id, ...form })
    else createMutation.mutate(form)
  }

  async function handleDelete(d) {
    const ok = await confirm({
      title: 'Supprimer ce département ?',
      message: `« ${d.name} » sera supprimé. Les spécialités liées seront aussi supprimées (cascade).`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(d.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const departments = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Départements"
        description="Filières principales de l'établissement (Informatique, Génie Civil, etc.)."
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
              {editing ? 'Modifier le département' : 'Nouveau département'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? 'Modifier le département' : 'Nouveau département'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nom" required>
                  <Input
                    required
                    placeholder="Nom"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Code" required hint="3-4 lettres en majuscules (ex : INFO).">
                  <Input
                    required
                    placeholder="Code (ex : INFO)"
                    value={form.code}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Description">
                <Input
                  placeholder="Description (facultatif)"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </Field>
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

      {!isLoading && !error && departments.length === 0 && (
        <EmptyState
          title="Aucun département."
          description={isAdmin ? 'Créez le premier département pour commencer.' : null}
        />
      )}

      {!isLoading && !error && departments.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Nom</TH>
                <TH>Code</TH>
                <TH>Description</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {departments.map((d) => (
                <TR key={d.id}>
                  <TD className="font-medium text-slate-800">{d.name}</TD>
                  <TD>
                    <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{d.code}</code>
                  </TD>
                  <TD className="text-slate-500">{d.description ?? '—'}</TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(d)}>
                          Modifier
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Trash2}
                          onClick={() => handleDelete(d)}
                          loading={deleteMutation.isPending && deleteMutation.variables === d.id}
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
