import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, GraduationCap, Search } from 'lucide-react'
import { listTeachers, createTeacher, updateTeacher, deleteTeacher } from './api'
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

const EMPTY_FORM = { name: '', email: '', password: '' }

export default function TeachersPage() {
  const { user } = useAuth()
  const isAdmin = user?.roles?.includes('admin')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const { data, isLoading, error } = useQuery({
    queryKey: ['teachers', { page, q }],
    queryFn: () => listTeachers({ page, q: q || undefined }),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['teachers'] })

  const createMutation = useMutation({
    mutationFn: createTeacher,
    onSuccess: () => { notifySuccess('Enseignant créé.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateTeacher(id, payload),
    onSuccess: () => { notifySuccess('Enseignant mis à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteTeacher,
    onSuccess: () => { notifySuccess('Enseignant supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY_FORM); setShowForm(true) }
  function openEdit(t) {
    setEditing(t)
    setForm({ name: t.name ?? '', email: t.email ?? '', password: '' })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY_FORM) }

  function handleSubmit(e) {
    e.preventDefault()
    if (editing) {
      const payload = { name: form.name, email: form.email }
      if (form.password) payload.password = form.password
      updateMutation.mutate({ id: editing.id, ...payload })
    } else {
      createMutation.mutate({
        name: form.name,
        email: form.email,
        password: form.password,
      })
    }
  }

  async function handleDelete(t) {
    const ok = await confirm({
      title: 'Supprimer cet enseignant ?',
      message: `« ${t.name} » sera supprimé. Si l'enseignant a des séances assignées, la suppression sera bloquée.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(t.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const teachers = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Enseignants"
        description="Gérez les comptes enseignants — créez, modifiez ou supprimez."
        actions={
          isAdmin && !showForm && (
            <Button variant="accent" icon={Plus} onClick={openCreate}>+ Nouveau</Button>
          )
        }
      />

      {!showForm && (
        <div className="flex items-center gap-2 max-w-md">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1) }}
              placeholder="Rechercher par nom ou email…"
              className="pl-9"
            />
          </div>
        </div>
      )}

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {isAdmin && showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800">
              {editing ? "Modifier l'enseignant" : 'Nouvel enseignant'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? "Modifier l'enseignant" : 'Nouvel enseignant'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nom complet" required>
                  <Input
                    required
                    placeholder="Nom complet"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Email" required>
                  <Input
                    required
                    type="email"
                    placeholder="prenom.nom@enseignant.test"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  />
                </Field>
              </div>

              <Field
                label={editing ? 'Nouveau mot de passe' : 'Mot de passe'}
                required={!editing}
                hint={editing ? 'Laissez vide pour conserver le mot de passe actuel. Minimum 8 caractères sinon.' : 'Minimum 8 caractères.'}
              >
                <Input
                  required={!editing}
                  type="password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </Field>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button variant="secondary" type="button" onClick={closeForm} disabled={isPending}>
                  Annuler
                </Button>
                <Button variant="primary" type="submit" loading={isPending}>
                  {editing ? 'Enregistrer' : 'Créer'}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {!isLoading && !error && teachers.length === 0 && !showForm && (
        <EmptyState
          icon={GraduationCap}
          title="Aucun enseignant."
          description={q ? 'Aucun enseignant ne correspond à la recherche.' : 'Ajoutez le premier enseignant via le bouton « + Nouveau ».'}
        />
      )}

      {!isLoading && !error && teachers.length > 0 && !showForm && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Nom</TH>
                <TH>Email</TH>
                {isAdmin && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {teachers.map((t) => (
                <TR key={t.id}>
                  <TD className="font-medium text-slate-800">{t.name}</TD>
                  <TD className="text-slate-600">{t.email}</TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => openEdit(t)}
                          className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                          aria-label={`Modifier ${t.name}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDelete(t)}
                          className="p-1.5 rounded text-red-600 hover:bg-red-50"
                          aria-label={`Supprimer ${t.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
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
