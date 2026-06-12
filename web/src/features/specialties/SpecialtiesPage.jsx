import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, UserCog } from 'lucide-react'
import { listSpecialties, createSpecialty, updateSpecialty, deleteSpecialty } from './api'
import { listDepartments } from '../departments/api'
import { useAuth } from '../auth/AuthProvider'
import AssignHeadTeacherModal from './AssignHeadTeacherModal'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { Field, Input, Select } from '../../ui/Field'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'

const EMPTY = { name: '', code: '', description: '', department_id: '' }

export default function SpecialtiesPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [assigning, setAssigning] = useState(null) // specialty for head-teacher modal

  const { data, isLoading, error } = useQuery({
    queryKey: ['specialties', { page }],
    queryFn: () => listSpecialties({ page }),
    placeholderData: keepPreviousData,
  })

  const { data: deptData } = useQuery({
    queryKey: ['departments'],
    queryFn: () => listDepartments({ perPage: 100 }),
    enabled: isAdmin,
  })

  const departments = deptData?.data ?? []

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['specialties'] })

  const createMutation = useMutation({
    mutationFn: createSpecialty,
    onSuccess: () => { notifySuccess('Spécialité créée.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateSpecialty(id, payload),
    onSuccess: () => { notifySuccess('Spécialité mise à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteSpecialty,
    onSuccess: () => { notifySuccess('Spécialité supprimée.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(s) {
    setEditing(s)
    setForm({
      name: s.name,
      code: s.code,
      description: s.description ?? '',
      department_id: s.department_id ?? '',
    })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = { ...form, department_id: Number(form.department_id) || null }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  async function handleDelete(s) {
    const ok = await confirm({
      title: 'Supprimer cette spécialité ?',
      message: `« ${s.name} » sera supprimée définitivement.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(s.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const specialties = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Spécialités"
        description="Filières de spécialisation rattachées à un département (ex : Génie Logiciel)."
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
              {editing ? 'Modifier la spécialité' : 'Nouvelle spécialité'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? 'Modifier la spécialité' : 'Nouvelle spécialité'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Département" required>
                  <Select
                    required
                    value={form.department_id}
                    onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value }))}
                  >
                    <option value="">— Département —</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Code" required>
                  <Input
                    required
                    placeholder="Code (ex : GL)"
                    value={form.code}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  />
                </Field>
              </div>
              <Field label="Nom" required>
                <Input
                  required
                  placeholder="Nom"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </Field>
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

      {!isLoading && !error && specialties.length === 0 && (
        <EmptyState title="Aucune spécialité." description={isAdmin ? 'Créez la première spécialité.' : null} />
      )}

      {!isLoading && !error && specialties.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Nom</TH>
                <TH>Code</TH>
                <TH>Département</TH>
                <TH>Responsable</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {specialties.map((s) => (
                <TR key={s.id}>
                  <TD className="font-medium text-slate-800">{s.name}</TD>
                  <TD>
                    <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{s.code}</code>
                  </TD>
                  <TD>
                    {s.department?.name ? <Badge tone="indigo">{s.department.name}</Badge> : '—'}
                  </TD>
                  <TD>
                    {s.head_teacher?.name
                      ? <Badge tone="emerald">{s.head_teacher.name}</Badge>
                      : <span className="text-slate-400 italic text-xs">Non affecté</span>}
                  </TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={UserCog} onClick={() => setAssigning(s)}>
                          Affecter enseignant
                        </Button>
                        <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(s)}>Modifier</Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Trash2}
                          onClick={() => handleDelete(s)}
                          loading={deleteMutation.isPending && deleteMutation.variables === s.id}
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

      {assigning && (
        <AssignHeadTeacherModal specialty={assigning} onClose={() => setAssigning(null)} />
      )}
    </div>
  )
}
