import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Calendar } from 'lucide-react'
import { listAcademicYears, createAcademicYear, updateAcademicYear, deleteAcademicYear } from './api'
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

const EMPTY = { name: '', starts_on: '', ends_on: '' }

export default function AcademicYearsPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)

  const { data, isLoading, error } = useQuery({
    queryKey: ['academic-years', { page }],
    queryFn: () => listAcademicYears({ page }),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['academic-years'] })

  const createMutation = useMutation({
    mutationFn: createAcademicYear,
    onSuccess: () => { notifySuccess('Année créée.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateAcademicYear(id, payload),
    onSuccess: () => { notifySuccess('Année mise à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAcademicYear,
    onSuccess: () => { notifySuccess('Année supprimée.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(y) {
    setEditing(y)
    setForm({ name: y.name, starts_on: y.starts_on ?? '', ends_on: y.ends_on ?? '' })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = {
      name: form.name,
      starts_on: form.starts_on || null,
      ends_on: form.ends_on || null,
    }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  async function handleDelete(y) {
    const ok = await confirm({
      title: 'Supprimer cette année ?',
      message: `L'année « ${y.name} » sera supprimée. Cette opération est irréversible.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(y.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const years = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Années académiques"
        description="Périodes annuelles de l'établissement (ex : 2025-2026)."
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
              {editing ? "Modifier l'année" : "Nouvelle année académique"}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? "Modifier l'année" : "Nouvelle année"}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}
              <Field label="Nom" required hint='Format conseillé : "AAAA-AAAA"'>
                <Input
                  required
                  placeholder="2025-2026"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Début">
                  <Input
                    type="date"
                    value={form.starts_on}
                    onChange={(e) => setForm((f) => ({ ...f, starts_on: e.target.value }))}
                  />
                </Field>
                <Field label="Fin">
                  <Input
                    type="date"
                    value={form.ends_on}
                    onChange={(e) => setForm((f) => ({ ...f, ends_on: e.target.value }))}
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

      {!isLoading && !error && years.length === 0 && (
        <EmptyState
          icon={Calendar}
          title="Aucune année académique."
          description={isAdmin ? 'Ajoutez la première année pour démarrer.' : null}
        />
      )}

      {!isLoading && !error && years.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Année</TH>
                <TH>Période</TH>
                <TH>Statut</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {years.map((y) => (
                <TR key={y.id}>
                  <TD className="font-medium text-slate-800">{y.name}</TD>
                  <TD className="text-slate-600">
                    {y.starts_on && y.ends_on ? `${y.starts_on} → ${y.ends_on}` : '—'}
                  </TD>
                  <TD>{y.is_current ? <Badge tone="emerald">En cours</Badge> : <Badge tone="slate">Inactive</Badge>}</TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(y)}>Modifier</Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Trash2}
                          onClick={() => handleDelete(y)}
                          loading={deleteMutation.isPending && deleteMutation.variables === y.id}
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
