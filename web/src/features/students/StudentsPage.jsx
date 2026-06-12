import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useRef } from 'react'
import { Plus, Pencil, Trash2, UserSquare2, History, Download, Upload } from 'lucide-react'
import { listStudents, createStudent, updateStudent, deleteStudent, studentExportUrl, importStudents } from './api'
import StudentHistoryModal from './StudentHistoryModal'
import { useAuth } from '../auth/AuthProvider'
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

const EMPTY_CREATE = { name: '', email: '', password: '', student_number: '', cin: '', birth_date: '', birth_place: '', address: '', gender: '', phone: '' }

const GENDER_LABELS = { M: 'Masculin', F: 'Féminin', X: 'Autre' }

export default function StudentsPage() {
  const { user } = useAuth()
  const canManage = user?.roles?.includes('admin') || user?.roles?.includes('agent')
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const isAdmin = user?.roles?.includes('admin')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_CREATE)
  const [historyStudent, setHistoryStudent] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['students', { page, search }],
    queryFn: () => listStudents({ page, search: search || undefined }),
    placeholderData: keepPreviousData,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['students'] })

  const createMutation = useMutation({
    mutationFn: createStudent,
    onSuccess: () => { notifySuccess('Étudiant créé.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateStudent(id, payload),
    onSuccess: () => { notifySuccess('Étudiant mis à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteStudent,
    onSuccess: () => { notifySuccess('Étudiant supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY_CREATE); setShowForm(true) }
  function openEdit(s) {
    setEditing(s)
    setForm({
      name: '', email: '', password: '',
      student_number: s.student_number ?? '',
      cin: s.cin ?? '',
      birth_date: s.birth_date ?? '',
      birth_place: s.birth_place ?? '',
      address: s.address ?? '',
      gender: s.gender ?? '',
      phone: s.phone ?? '',
    })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY_CREATE) }

  function handleSubmit(e) {
    e.preventDefault()
    if (editing) {
      const payload = {
        student_number: form.student_number,
        cin: form.cin || null,
        birth_date: form.birth_date || null,
        birth_place: form.birth_place || null,
        address: form.address || null,
        gender: form.gender || null,
        phone: form.phone || null,
      }
      updateMutation.mutate({ id: editing.id, ...payload })
    } else {
      const payload = {
        name: form.name,
        email: form.email,
        password: form.password,
        student_number: form.student_number,
        cin: form.cin || null,
        birth_date: form.birth_date || null,
        birth_place: form.birth_place || null,
        address: form.address || null,
        gender: form.gender || null,
        phone: form.phone || null,
      }
      createMutation.mutate(payload)
    }
  }

  async function handleDelete(s) {
    const ok = await confirm({
      title: 'Supprimer cet étudiant ?',
      message: `« ${s.user?.name ?? s.student_number} » sera supprimé. Le compte utilisateur et toutes les inscriptions associées seront aussi supprimés (cascade).`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(s.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const students = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Étudiants"
        description="Dossiers étudiants — créez, modifiez ou supprimez les comptes."
        actions={
          canManage && !showForm && (
            <div className="flex flex-wrap gap-2">
              <ImportExportToolbar onImported={() => invalidate()} />
              <Button variant="accent" icon={Plus} onClick={openCreate}>+ Nouveau</Button>
            </div>
          )
        }
      />

      <div className="flex items-end gap-3">
        <Field label="Recherche" hint="Par nom, e-mail, n° étudiant ou CIN.">
          <Input
            type="search"
            placeholder="Ex : 200001 ou Imen"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            aria-label="Rechercher un étudiant"
          />
        </Field>
        {data?.meta?.total !== undefined && (
          <div className="text-sm text-slate-600 pb-2">
            <span className="px-2 py-1 rounded bg-slate-100">{data.meta.total} résultat{data.meta.total > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {canManage && showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800">
              {editing ? 'Modifier les informations' : 'Nouvel étudiant'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? "Modifier l'étudiant" : 'Nouvel étudiant'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}

              {!editing && (
                <div className="space-y-3 pb-3 border-b border-slate-200">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Compte utilisateur</p>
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
                        placeholder="prenom.nom@etu.test"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                      />
                    </Field>
                  </div>
                  <Field label="Mot de passe" required hint="Minimum 8 caractères.">
                    <Input
                      required
                      type="password"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    />
                  </Field>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Informations étudiant</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Numéro étudiant" required>
                    <Input
                      required
                      placeholder="ETU-20250001"
                      value={form.student_number}
                      onChange={(e) => setForm((f) => ({ ...f, student_number: e.target.value }))}
                    />
                  </Field>
                  <Field label="CIN" required={!editing} hint="Carte d'identité nationale (8 chiffres).">
                    <Input
                      required={!editing}
                      placeholder="12345678"
                      value={form.cin}
                      onChange={(e) => setForm((f) => ({ ...f, cin: e.target.value }))}
                    />
                  </Field>
                  <Field label="Genre" required={!editing}>
                    <Select
                      required={!editing}
                      value={form.gender}
                      onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
                    >
                      <option value="">—</option>
                      <option value="M">Masculin</option>
                      <option value="F">Féminin</option>
                      <option value="X">Autre</option>
                    </Select>
                  </Field>
                  <Field label="Date de naissance" required={!editing}>
                    <Input
                      required={!editing}
                      type="date"
                      value={form.birth_date}
                      onChange={(e) => setForm((f) => ({ ...f, birth_date: e.target.value }))}
                    />
                  </Field>
                  <Field label="Lieu de naissance" required={!editing}>
                    <Input
                      required={!editing}
                      placeholder="Tunis"
                      value={form.birth_place}
                      onChange={(e) => setForm((f) => ({ ...f, birth_place: e.target.value }))}
                    />
                  </Field>
                  <Field label="Téléphone" required={!editing}>
                    <Input
                      required={!editing}
                      placeholder="+216 …"
                      value={form.phone}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    />
                  </Field>
                </div>
                <Field label="Adresse" required={!editing}>
                  <Input
                    required={!editing}
                    placeholder="12 rue de la République, Tunis"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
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

      {!isLoading && !error && students.length === 0 && (
        <EmptyState
          icon={UserSquare2}
          title="Aucun étudiant."
          description={canManage ? 'Inscrivez le premier étudiant.' : null}
        />
      )}

      {!isLoading && !error && students.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Étudiant</TH>
                <TH>Numéro</TH>
                <TH>Email</TH>
                <TH>Profil</TH>
                {canManage && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {students.map((s) => (
                <TR key={s.id}>
                  <TD>
                    <div className="font-medium text-slate-800">{s.user?.name ?? '—'}</div>
                  </TD>
                  <TD>
                    <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{s.student_number}</code>
                  </TD>
                  <TD className="text-slate-500">{s.user?.email ?? '—'}</TD>
                  <TD className="text-xs text-slate-500">
                    <div className="flex flex-wrap gap-1.5">
                      {s.cin && <Badge tone="indigo">CIN {s.cin}</Badge>}
                      {s.gender && <Badge tone="slate">{GENDER_LABELS[s.gender] ?? s.gender}</Badge>}
                      {s.birth_date && <Badge tone="slate">{s.birth_date}</Badge>}
                      {s.phone && <Badge tone="slate">{s.phone}</Badge>}
                    </div>
                  </TD>
                  {canManage && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        {isAdmin && (
                          <Button
                            size="xs"
                            variant="ghost"
                            icon={History}
                            onClick={() => setHistoryStudent(s)}
                            aria-label={`Historique de ${s.user?.name ?? s.student_number}`}
                          >
                            Historique
                          </Button>
                        )}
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

      {historyStudent && (
        <StudentHistoryModal
          student={historyStudent}
          onClose={() => setHistoryStudent(null)}
        />
      )}
    </div>
  )
}

function ImportExportToolbar({ onImported }) {
  const fileRef = useRef(null)

  const importMutation = useMutation({
    mutationFn: (file) => importStudents(file),
    onSuccess: (res) => {
      const skipped = res.total_errors > 0 ? ` (${res.total_errors} erreurs)` : ''
      notifySuccess(`Import : ${res.imported} créé(s), ${res.skipped} ignoré(s)${skipped}.`)
      onImported?.()
    },
    onError: (err) => notifyError(err),
  })

  function pick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    importMutation.mutate(file)
    e.target.value = '' // reset to allow re-uploading same file
  }

  return (
    <>
      <a
        href={studentExportUrl()}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50"
      >
        <Download size={16} /> Exporter CSV
      </a>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,.txt"
        onChange={pick}
        className="hidden"
      />
      <Button
        variant="ghost"
        icon={Upload}
        onClick={() => fileRef.current?.click()}
        loading={importMutation.isPending}
        className="bg-white border border-slate-200 hover:bg-slate-50"
      >
        Importer CSV
      </Button>
    </>
  )
}
