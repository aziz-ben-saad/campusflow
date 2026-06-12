import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Users2, UserSearch, UserCog, BookOpen, BarChart3 } from 'lucide-react'
import { listClassGroups, createClassGroup, updateClassGroup, deleteClassGroup } from './api'
import ClassGroupStudentsModal from './ClassGroupStudentsModal'
import AssignClassHeadTeacherModal from './AssignClassHeadTeacherModal'
import AssignSubjectsToClassModal from './AssignSubjectsToClassModal'
import ClassGroupDashboardModal from './ClassGroupDashboardModal'
import { listDepartments } from '../departments/api'
import { listSpecialties } from '../specialties/api'
import { listAcademicYears } from '../academic-years/api'
import { listLevels } from '../levels/api'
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

const EMPTY = { name: '', capacity: '', department_id: '', specialty_id: '', academic_year_id: '', level_id: '' }

export default function ClassGroupsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isAdmin = roles.includes('admin')
  const isAgent = roles.includes('agent')
  // Admin and agent (scolarité) can browse students of each class.
  const canSeeStudents = isAdmin || isAgent
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [studentsOf, setStudentsOf] = useState(null) // class group whose students we view
  const [assigningHead, setAssigningHead] = useState(null) // class group for head-teacher modal
  const [assigningSubjects, setAssigningSubjects] = useState(null) // class group for subjects modal
  const [dashboardOf, setDashboardOf] = useState(null) // class group whose dashboard we view

  const { data, isLoading, error } = useQuery({
    queryKey: ['class-groups', { page }],
    queryFn: () => listClassGroups({ page }),
    placeholderData: keepPreviousData,
  })

  const { data: deptData } = useQuery({
    queryKey: ['departments'],
    queryFn: () => listDepartments({ perPage: 100 }),
    enabled: isAdmin,
  })
  const { data: yearData } = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => listAcademicYears({ perPage: 100 }),
    enabled: isAdmin,
  })
  const { data: levelData } = useQuery({
    queryKey: ['levels'],
    queryFn: () => listLevels({ perPage: 100 }),
    enabled: isAdmin,
  })
  const { data: specData } = useQuery({
    queryKey: ['specialties', form.department_id],
    queryFn: () => listSpecialties({ departmentId: Number(form.department_id), perPage: 100 }),
    enabled: isAdmin && !!form.department_id,
  })

  const departments = deptData?.data ?? []
  const academicYears = yearData?.data ?? []
  const levels = levelData?.data ?? []
  const specialties = specData?.data ?? []

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['class-groups'] })

  const createMutation = useMutation({
    mutationFn: createClassGroup,
    onSuccess: () => { notifySuccess('Groupe créé.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateClassGroup(id, payload),
    onSuccess: () => { notifySuccess('Groupe mis à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteClassGroup,
    onSuccess: () => { notifySuccess('Groupe supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() { setEditing(null); setForm(EMPTY); setShowForm(true) }
  function openEdit(g) {
    setEditing(g)
    setForm({
      name: g.name,
      capacity: String(g.capacity),
      department_id: String(g.department_id ?? ''),
      specialty_id: String(g.specialty_id ?? ''),
      academic_year_id: String(g.academic_year_id ?? ''),
      level_id: String(g.level_id ?? ''),
    })
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY) }

  function handleSubmit(e) {
    e.preventDefault()
    const payload = {
      name: form.name,
      capacity: Number(form.capacity),
      department_id: Number(form.department_id) || null,
      specialty_id: Number(form.specialty_id) || null,
      academic_year_id: Number(form.academic_year_id) || null,
      level_id: Number(form.level_id) || null,
    }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  async function handleDelete(g) {
    const ok = await confirm({
      title: 'Supprimer ce groupe ?',
      message: `« ${g.name} » sera supprimé et les inscriptions détachées (class_group_id → NULL). La suppression est bloquée si le groupe contient des séances, des supports ou des devoirs.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(g.id)
  }

  const isPending = createMutation.isPending || updateMutation.isPending
  const mutationError = createMutation.error || updateMutation.error
  const groups = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Classes"
        description="Sections d'étudiants regroupés par département, spécialité, niveau et année."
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
              {editing ? 'Modifier le groupe' : 'Nouveau groupe de classe'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? 'Modifier le groupe' : 'Nouveau groupe'}
              className="space-y-4"
            >
              {mutationError && (
                <ErrorBlock message={mutationError?.response?.data?.message ?? 'Une erreur est survenue.'} />
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Année académique" required>
                  <Select
                    required
                    value={form.academic_year_id}
                    onChange={(e) => setForm((f) => ({ ...f, academic_year_id: e.target.value }))}
                  >
                    <option value="">— Année —</option>
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>{y.name}</option>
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
                <Field label="Département" required>
                  <Select
                    required
                    value={form.department_id}
                    onChange={(e) => setForm((f) => ({ ...f, department_id: e.target.value, specialty_id: '' }))}
                  >
                    <option value="">— Département —</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Spécialité" hint="Optionnel — laisse vide pour un tronc commun.">
                  <Select
                    value={form.specialty_id}
                    disabled={!form.department_id}
                    onChange={(e) => setForm((f) => ({ ...f, specialty_id: e.target.value }))}
                  >
                    <option value="">— Spécialité —</option>
                    {specialties.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Nom du groupe" required>
                  <Input
                    required
                    placeholder="L1-INFO-A"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  />
                </Field>
                <Field label="Capacité" required>
                  <Input
                    required
                    type="number"
                    min="1"
                    placeholder="25"
                    value={form.capacity}
                    onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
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

      {!isLoading && !error && groups.length === 0 && (
        <EmptyState
          icon={Users2}
          title="Aucun groupe."
          description={isAdmin ? 'Créez le premier groupe ou utilisez la distribution automatique.' : null}
        />
      )}

      {!isLoading && !error && groups.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Classe</TH>
                <TH>Capacité</TH>
                <TH>Niveau / Année</TH>
                <TH>Titulaire</TH>
                <TH>Matières</TH>
                {canSeeStudents && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {groups.map((g) => (
                <TR key={g.id}>
                  <TD>
                    <div className="font-medium text-slate-800">{g.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-1">
                      {g.department?.name && <Badge tone="indigo">{g.department.name}</Badge>}
                      {g.specialty?.name && <Badge tone="fuchsia">{g.specialty.name}</Badge>}
                    </div>
                  </TD>
                  <TD><Badge tone="emerald">{g.capacity} places</Badge></TD>
                  <TD className="text-sm text-slate-700 whitespace-nowrap">
                    {g.level?.name ? <Badge tone="sky">{g.level.name}</Badge> : '—'}
                    {g.academic_year?.name && <span className="block text-xs text-slate-500 mt-0.5">{g.academic_year.name}</span>}
                  </TD>
                  <TD>
                    {g.head_teacher?.name
                      ? <Badge tone="amber">{g.head_teacher.name}</Badge>
                      : <span className="text-slate-400 italic text-xs">Aucun</span>}
                  </TD>
                  <TD>
                    {g.subjects && g.subjects.length > 0 ? (
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {g.subjects.slice(0, 3).map((s) => (
                          <Badge key={s.id} tone="sky">{s.code ?? s.name}</Badge>
                        ))}
                        {g.subjects.length > 3 && (
                          <span className="text-xs text-slate-500">+{g.subjects.length - 3}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-xs">Aucune</span>
                    )}
                  </TD>
                  {canSeeStudents && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2 flex-wrap justify-end">
                        <Button size="xs" variant="ghost" icon={BarChart3} onClick={() => setDashboardOf(g)}>
                          Tableau
                        </Button>
                        <Button size="xs" variant="ghost" icon={UserSearch} onClick={() => setStudentsOf(g)}>
                          Étudiants
                        </Button>
                        {isAdmin && (
                          <Button size="xs" variant="ghost" icon={UserCog} onClick={() => setAssigningHead(g)}>
                            Titulaire
                          </Button>
                        )}
                        {isAdmin && (
                          <Button size="xs" variant="ghost" icon={BookOpen} onClick={() => setAssigningSubjects(g)}>
                            Matières
                          </Button>
                        )}
                        {isAdmin && <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(g)}>Modifier</Button>}
                        {isAdmin && (
                          <Button
                            size="xs"
                            variant="ghost"
                            icon={Trash2}
                            onClick={() => handleDelete(g)}
                            loading={deleteMutation.isPending && deleteMutation.variables === g.id}
                            className="text-red-600 hover:bg-red-50"
                          >
                            Supprimer
                          </Button>
                        )}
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

      {studentsOf && (
        <ClassGroupStudentsModal
          classGroup={studentsOf}
          onClose={() => setStudentsOf(null)}
        />
      )}
      {assigningHead && (
        <AssignClassHeadTeacherModal
          classGroup={assigningHead}
          onClose={() => setAssigningHead(null)}
        />
      )}
      {assigningSubjects && (
        <AssignSubjectsToClassModal
          classGroup={assigningSubjects}
          onClose={() => setAssigningSubjects(null)}
        />
      )}
      {dashboardOf && (
        <ClassGroupDashboardModal
          classGroup={dashboardOf}
          onClose={() => setDashboardOf(null)}
        />
      )}
    </div>
  )
}
