import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, BookOpen, Users } from 'lucide-react'
import { listSubjects, createSubject, updateSubject, deleteSubject } from './api'
import { listDepartments } from '../departments/api'
import { listLevels } from '../levels/api'
import { useAuth } from '../auth/AuthProvider'
import AssignTeachersModal from './AssignTeachersModal'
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

const EMPTY = { name: '', code: '', description: '', department_id: '', level_id: '' }

export default function SubjectsPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [assigning, setAssigning] = useState(null) // subject we're attaching teachers to

  const { data, isLoading, error } = useQuery({
    queryKey: ['subjects', { page }],
    queryFn: () => listSubjects({ page }),
    placeholderData: keepPreviousData,
  })

  const { data: deptData } = useQuery({
    queryKey: ['departments'],
    queryFn: () => listDepartments({ perPage: 100 }),
    enabled: isAdmin,
  })
  const { data: levelData } = useQuery({
    queryKey: ['levels'],
    queryFn: () => listLevels({ perPage: 100 }),
    enabled: isAdmin,
  })

  const departments = deptData?.data ?? []
  const levels = levelData?.data ?? []

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['subjects'] })

  const createMutation = useMutation({
    mutationFn: createSubject,
    onSuccess: () => { notifySuccess('Matière créée.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateSubject(id, payload),
    onSuccess: () => { notifySuccess('Matière mise à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteSubject,
    onSuccess: () => { notifySuccess('Matière supprimée.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(s) {
    setEditing(s)
    setForm({
      name: s.name,
      code: s.code,
      description: s.description ?? '',
      department_id: String(s.department_id ?? ''),
      level_id: String(s.level_id ?? ''),
    })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = {
      name: form.name,
      code: form.code,
      description: form.description || null,
      department_id: Number(form.department_id) || null,
      level_id: Number(form.level_id) || null,
    }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  async function handleDelete(s) {
    const ok = await confirm({
      title: 'Supprimer cette matière ?',
      message: `« ${s.name} » sera supprimée.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(s.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const subjects = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Matières"
        description="Catalogue des cours rattachés à un département et un niveau."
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
              {editing ? 'Modifier la matière' : 'Nouvelle matière'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? 'Modifier la matière' : 'Nouvelle matière'}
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
                <Field label="Niveau" required>
                  <Select
                    required
                    value={form.level_id}
                    onChange={(e) => setForm((f) => ({ ...f, level_id: e.target.value }))}
                  >
                    <option value="">— Niveau —</option>
                    {levels.map((l) => (
                      <option key={l.id} value={l.id}>{l.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nom" required>
                  <Input
                    required
                    placeholder="Nom de la matière"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Code" required>
                  <Input
                    required
                    placeholder="Code (ex : ALGO101)"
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

      {!isLoading && !error && subjects.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title="Aucune matière."
          description={isAdmin ? 'Ajoutez la première matière du catalogue.' : null}
        />
      )}

      {!isLoading && !error && subjects.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Nom</TH>
                <TH>Code</TH>
                <TH>Département</TH>
                <TH>Niveau</TH>
                <TH>Enseignants</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {subjects.map((s) => (
                <TR key={s.id}>
                  <TD className="font-medium text-slate-800">{s.name}</TD>
                  <TD>
                    <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{s.code}</code>
                  </TD>
                  <TD>{s.department?.name ? <Badge tone="indigo">{s.department.name}</Badge> : '—'}</TD>
                  <TD>{s.level?.name ? <Badge tone="sky">{s.level.name}</Badge> : '—'}</TD>
                  <TD>
                    {s.teachers && s.teachers.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {s.teachers.map((t) => (
                          <Badge key={t.id} tone="emerald">{t.name}</Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-xs">Non affectés</span>
                    )}
                  </TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={Users} onClick={() => setAssigning(s)}>
                          Affecter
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
        <AssignTeachersModal subject={assigning} onClose={() => setAssigning(null)} />
      )}
    </div>
  )
}
