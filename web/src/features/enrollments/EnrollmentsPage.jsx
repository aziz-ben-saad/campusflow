import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, ScrollText, UserPlus, UserCheck } from 'lucide-react'
import { listEnrollments, createEnrollment, updateEnrollment, deleteEnrollment } from './api'
import { listStudents, createStudent } from '../students/api'
import { listAcademicYears } from '../academic-years/api'
import { listDepartments } from '../departments/api'
import { listSpecialties } from '../specialties/api'
import { listLevels } from '../levels/api'
import { listClassGroups } from '../class-groups/api'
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

const STATUS_OPTIONS = [
  { value: 'enrolled', label: 'Inscrit' },
  { value: 'repeating', label: 'Redoublement' },
  { value: 'withdrawn', label: 'Retiré' },
  { value: 'graduated', label: 'Diplômé' },
]

const STATUS_TONES = {
  enrolled: 'emerald',
  repeating: 'amber',
  withdrawn: 'red',
  graduated: 'indigo',
}

const EMPTY_ENROLL = {
  student_id: '',
  academic_year_id: '',
  department_id: '',
  specialty_id: '',
  level_id: '',
  class_group_id: '',
  status: 'enrolled',
}

const EMPTY_STUDENT = {
  name: '',
  email: '',
  password: '',
  student_number: '',
  cin: '',
  birth_date: '',
  birth_place: '',
  address: '',
  gender: '',
  phone: '',
}

export default function EnrollmentsPage() {
  const { user } = useAuth()
  const canManage = user?.roles?.includes('admin') || user?.roles?.includes('agent')
  const queryClient = useQueryClient()
  const confirm = useConfirm()

  const [page, setPage] = useState(1)
  const [filterStudentId, setFilterStudentId] = useState('')
  const [filterYearId, setFilterYearId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [studentMode, setStudentMode] = useState('existing') // 'existing' | 'new'
  const [enrollForm, setEnrollForm] = useState(EMPTY_ENROLL)
  const [studentForm, setStudentForm] = useState(EMPTY_STUDENT)
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Main list with filters
  const { data, isLoading, error } = useQuery({
    queryKey: ['enrollments', { page, filterStudentId, filterYearId }],
    queryFn: () =>
      listEnrollments({
        page,
        studentId: filterStudentId || undefined,
        academicYearId: filterYearId || undefined,
      }),
    placeholderData: keepPreviousData,
  })

  // Reference data
  const studentsQuery = useQuery({
    queryKey: ['students', 'all'],
    queryFn: () => listStudents({ perPage: 100 }),
    enabled: canManage,
  })
  const yearsQuery = useQuery({
    queryKey: ['academic-years', 'all'],
    queryFn: () => listAcademicYears({ perPage: 100 }),
  })
  const deptsQuery = useQuery({
    queryKey: ['departments', 'all'],
    queryFn: () => listDepartments({ perPage: 100 }),
    enabled: canManage,
  })
  const levelsQuery = useQuery({
    queryKey: ['levels', 'all'],
    queryFn: () => listLevels({ perPage: 100 }),
    enabled: canManage,
  })
  const specsQuery = useQuery({
    queryKey: ['specialties', { departmentId: enrollForm.department_id }],
    queryFn: () =>
      listSpecialties({ perPage: 100, departmentId: Number(enrollForm.department_id) }),
    enabled: canManage && !!enrollForm.department_id,
  })
  const groupsQuery = useQuery({
    queryKey: ['class-groups', 'all', { academicYearId: enrollForm.academic_year_id }],
    queryFn: () =>
      listClassGroups({
        perPage: 100,
        academicYearId: enrollForm.academic_year_id ? Number(enrollForm.academic_year_id) : undefined,
      }),
    enabled: canManage && !!enrollForm.academic_year_id,
  })

  const students = studentsQuery.data?.data ?? []
  const years = yearsQuery.data?.data ?? []
  const depts = deptsQuery.data?.data ?? []
  const levels = levelsQuery.data?.data ?? []
  const specs = specsQuery.data?.data ?? []
  const groups = groupsQuery.data?.data ?? []

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['enrollments'] })
    queryClient.invalidateQueries({ queryKey: ['students'] })
  }

  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateEnrollment(id, payload),
    onSuccess: () => { notifySuccess('Inscription mise à jour.'); invalidate(); closeForm() },
    onError: (err) => notifyError(err),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteEnrollment,
    onSuccess: () => { notifySuccess('Inscription supprimée.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function openCreate() {
    setEditing(null)
    setStudentMode('existing')
    setEnrollForm(EMPTY_ENROLL)
    setStudentForm(EMPTY_STUDENT)
    setSubmitError(null)
    setShowForm(true)
  }
  function openEdit(e) {
    setEditing(e)
    setStudentMode('existing')
    setEnrollForm({
      student_id: String(e.student_id ?? ''),
      academic_year_id: String(e.academic_year_id ?? ''),
      department_id: String(e.department_id ?? ''),
      specialty_id: String(e.specialty_id ?? ''),
      level_id: String(e.level_id ?? ''),
      class_group_id: String(e.class_group_id ?? ''),
      status: e.status ?? 'enrolled',
    })
    setShowForm(true)
  }
  function closeForm() {
    setShowForm(false)
    setEditing(null)
    setEnrollForm(EMPTY_ENROLL)
    setStudentForm(EMPTY_STUDENT)
    setSubmitError(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitError(null)

    if (editing) {
      const payload = {
        student_id: Number(enrollForm.student_id) || null,
        academic_year_id: Number(enrollForm.academic_year_id) || null,
        department_id: Number(enrollForm.department_id) || null,
        specialty_id: Number(enrollForm.specialty_id) || null,
        level_id: Number(enrollForm.level_id) || null,
        class_group_id: Number(enrollForm.class_group_id) || null,
        status: enrollForm.status,
      }
      updateMutation.mutate({ id: editing.id, ...payload })
      return
    }

    setIsSubmitting(true)
    try {
      let studentId = Number(enrollForm.student_id) || null

      if (studentMode === 'new') {
        const created = await createStudent({
          name: studentForm.name,
          email: studentForm.email,
          password: studentForm.password,
          student_number: studentForm.student_number,
          cin: studentForm.cin || null,
          birth_date: studentForm.birth_date || null,
          birth_place: studentForm.birth_place || null,
          address: studentForm.address || null,
          gender: studentForm.gender || null,
          phone: studentForm.phone || null,
        })
        studentId = created.id
      }

      if (!studentId) {
        setSubmitError({ message: 'Veuillez sélectionner ou créer un étudiant.' })
        setIsSubmitting(false)
        return
      }

      await createEnrollment({
        student_id: studentId,
        academic_year_id: Number(enrollForm.academic_year_id) || null,
        department_id: Number(enrollForm.department_id) || null,
        specialty_id: Number(enrollForm.specialty_id) || null,
        level_id: Number(enrollForm.level_id) || null,
        class_group_id: Number(enrollForm.class_group_id) || null,
        status: enrollForm.status,
      })

      notifySuccess(
        studentMode === 'new'
          ? 'Étudiant créé et inscrit.'
          : 'Inscription créée.',
      )
      invalidate()
      closeForm()
    } catch (err) {
      setSubmitError(err)
      notifyError(err)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDelete(e) {
    const ok = await confirm({
      title: 'Supprimer cette inscription ?',
      message: `L'inscription de « ${e.student?.user?.name ?? 'cet étudiant'} » pour ${e.academic_year?.name ?? 'cette année'} sera supprimée.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(e.id)
  }

  const isPending = isSubmitting || updateMutation.isPending
  const enrollments = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Inscriptions"
        description="Affecte un étudiant à une année, un département, un niveau et éventuellement une spécialité ou un groupe."
        actions={
          canManage && !showForm && (
            <Button variant="accent" icon={Plus} onClick={openCreate}>+ Nouvelle inscription</Button>
          )
        }
      />

      {/* Filtres */}
      <Card>
        <CardBody className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <Field label="Filtrer par étudiant">
              <Select
                value={filterStudentId}
                onChange={(e) => { setFilterStudentId(e.target.value); setPage(1) }}
              >
                <option value="">Tous les étudiants</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.user?.name} — {s.student_number}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex-1 min-w-[200px]">
            <Field label="Filtrer par année">
              <Select
                value={filterYearId}
                onChange={(e) => { setFilterYearId(e.target.value); setPage(1) }}
              >
                <option value="">Toutes les années</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.is_current ? `${y.name} (en cours)` : y.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {(filterStudentId || filterYearId) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => { setFilterStudentId(''); setFilterYearId(''); setPage(1) }}
            >
              Réinitialiser
            </Button>
          )}
        </CardBody>
      </Card>

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {canManage && showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800">
              {editing ? "Modifier l'inscription" : 'Nouvelle inscription'}
            </h3>
          </CardHeader>
          <CardBody>
            <form
              onSubmit={handleSubmit}
              aria-label={editing ? "Modifier l'inscription" : 'Nouvelle inscription'}
              className="space-y-5"
            >
              {submitError && (
                <ErrorBlock message={submitError?.response?.data?.message ?? submitError?.message ?? 'Une erreur est survenue.'} />
              )}

              {/* Sélecteur étudiant : existant vs nouveau */}
              {!editing && (
                <div className="space-y-3 pb-4 border-b border-slate-200">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Étudiant</p>
                  <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => setStudentMode('existing')}
                      className={[
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition',
                        studentMode === 'existing'
                          ? 'bg-white shadow-sm font-medium text-slate-800'
                          : 'text-slate-500 hover:text-slate-700',
                      ].join(' ')}
                    >
                      <UserCheck size={14} /> Étudiant existant
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentMode('new')}
                      className={[
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition',
                        studentMode === 'new'
                          ? 'bg-white shadow-sm font-medium text-slate-800'
                          : 'text-slate-500 hover:text-slate-700',
                      ].join(' ')}
                    >
                      <UserPlus size={14} /> Nouvel étudiant
                    </button>
                  </div>

                  {studentMode === 'existing' ? (
                    <>
                      <Field label="Étudiant" required>
                        <Select
                          required
                          value={enrollForm.student_id}
                          onChange={(e) => setEnrollForm((f) => ({ ...f, student_id: e.target.value }))}
                        >
                          <option value="">— Choisir un étudiant —</option>
                          {students.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.user?.name} — {s.student_number}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      {enrollForm.student_id && (() => {
                        const picked = students.find((s) => String(s.id) === String(enrollForm.student_id))
                        if (!picked) return null
                        const initial = (picked.user?.name ?? '?').charAt(0).toUpperCase()
                        const fields = [
                          ['Email', picked.user?.email],
                          ['N° étudiant', picked.student_number],
                          ['CIN', picked.cin],
                          ['Téléphone', picked.phone],
                          ['Date de naissance', picked.birth_date],
                          ['Lieu de naissance', picked.birth_place],
                          ['Adresse', picked.address],
                        ].filter(([, v]) => v)
                        return (
                          <div className="mt-3 p-4 rounded-lg border border-slate-200 bg-slate-50">
                            <div className="flex items-start gap-3">
                              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-400 to-brand-500 text-white text-sm font-semibold grid place-items-center shrink-0">
                                {initial}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-slate-800">{picked.user?.name}</div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  Coordonnées déjà enregistrées — pas besoin de les ressaisir.
                                </p>
                                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 mt-3 text-xs">
                                  {fields.map(([label, value]) => (
                                    <div key={label} className="flex gap-2">
                                      <dt className="text-slate-500 shrink-0">{label} :</dt>
                                      <dd className="text-slate-700 truncate">{value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            </div>
                          </div>
                        )
                      })()}
                    </>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Nom complet" required>
                          <Input
                            required
                            placeholder="Ahmed Karoui"
                            value={studentForm.name}
                            onChange={(e) => setStudentForm((f) => ({ ...f, name: e.target.value }))}
                          />
                        </Field>
                        <Field label="Email" required>
                          <Input
                            required
                            type="email"
                            placeholder="ahmed.karoui@etu.test"
                            value={studentForm.email}
                            onChange={(e) => setStudentForm((f) => ({ ...f, email: e.target.value }))}
                          />
                        </Field>
                        <Field label="Mot de passe" required hint="Minimum 8 caractères.">
                          <Input
                            required
                            type="password"
                            placeholder="••••••••"
                            value={studentForm.password}
                            onChange={(e) => setStudentForm((f) => ({ ...f, password: e.target.value }))}
                          />
                        </Field>
                        <Field label="Numéro étudiant" required>
                          <Input
                            required
                            placeholder="ETU-20260001"
                            value={studentForm.student_number}
                            onChange={(e) => setStudentForm((f) => ({ ...f, student_number: e.target.value }))}
                          />
                        </Field>
                        <Field label="CIN" hint="Carte d'identité (8 chiffres).">
                          <Input
                            placeholder="12345678"
                            value={studentForm.cin}
                            onChange={(e) => setStudentForm((f) => ({ ...f, cin: e.target.value }))}
                          />
                        </Field>
                        <Field label="Genre">
                          <Select
                            value={studentForm.gender}
                            onChange={(e) => setStudentForm((f) => ({ ...f, gender: e.target.value }))}
                          >
                            <option value="">—</option>
                            <option value="M">Masculin</option>
                            <option value="F">Féminin</option>
                            <option value="X">Autre</option>
                          </Select>
                        </Field>
                        <Field label="Date de naissance">
                          <Input
                            type="date"
                            value={studentForm.birth_date}
                            onChange={(e) => setStudentForm((f) => ({ ...f, birth_date: e.target.value }))}
                          />
                        </Field>
                        <Field label="Lieu de naissance">
                          <Input
                            placeholder="Tunis"
                            value={studentForm.birth_place}
                            onChange={(e) => setStudentForm((f) => ({ ...f, birth_place: e.target.value }))}
                          />
                        </Field>
                        <Field label="Téléphone">
                          <Input
                            placeholder="+216 …"
                            value={studentForm.phone}
                            onChange={(e) => setStudentForm((f) => ({ ...f, phone: e.target.value }))}
                          />
                        </Field>
                      </div>
                      <Field label="Adresse">
                        <Input
                          placeholder="12 rue de la République, Tunis"
                          value={studentForm.address}
                          onChange={(e) => setStudentForm((f) => ({ ...f, address: e.target.value }))}
                        />
                      </Field>
                    </div>
                  )}
                </div>
              )}

              {/* Sélecteur étudiant pour le mode édition */}
              {editing && (
                <Field label="Étudiant" required>
                  <Select
                    required
                    disabled
                    value={enrollForm.student_id}
                    onChange={(e) => setEnrollForm((f) => ({ ...f, student_id: e.target.value }))}
                  >
                    <option value="">—</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.user?.name} — {s.student_number}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              {/* Détails inscription */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Inscription</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Année académique" required>
                    <Select
                      required
                      value={enrollForm.academic_year_id}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, academic_year_id: e.target.value, class_group_id: '' }))}
                    >
                      <option value="">— Année —</option>
                      {years.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.is_current ? `${y.name} (en cours)` : y.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Niveau" required>
                    <Select
                      required
                      value={enrollForm.level_id}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, level_id: e.target.value }))}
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
                      value={enrollForm.department_id}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, department_id: e.target.value, specialty_id: '' }))}
                    >
                      <option value="">— Département —</option>
                      {depts.map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Spécialité" hint="Optionnel — laisse vide pour tronc commun.">
                    <Select
                      value={enrollForm.specialty_id}
                      disabled={!enrollForm.department_id}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, specialty_id: e.target.value }))}
                    >
                      <option value="">— Tronc commun —</option>
                      {specs.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Groupe de classe" hint="Optionnel — peut être attribué via Distribution.">
                    <Select
                      value={enrollForm.class_group_id}
                      disabled={!enrollForm.academic_year_id}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, class_group_id: e.target.value }))}
                    >
                      <option value="">— Aucun groupe —</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Statut" required>
                    <Select
                      required
                      value={enrollForm.status}
                      onChange={(e) => setEnrollForm((f) => ({ ...f, status: e.target.value }))}
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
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

      {!isLoading && !error && enrollments.length === 0 && (
        <EmptyState
          icon={ScrollText}
          title="Aucune inscription."
          description={canManage ? 'Créez la première inscription pour rattacher un étudiant à un cursus.' : null}
        />
      )}

      {!isLoading && !error && enrollments.length > 0 && (
        <>
          <Table>
            <THead>
              <TR>
                <TH>Étudiant</TH>
                <TH>Année</TH>
                <TH>Département</TH>
                <TH>Spécialité</TH>
                <TH>Niveau</TH>
                <TH>Groupe</TH>
                <TH>Statut</TH>
                {canManage && <TH className="text-right">Actions</TH>}
              </TR>
            </THead>
            <TBody>
              {enrollments.map((e) => (
                <TR key={e.id}>
                  <TD>
                    <div className="font-medium text-slate-800">{e.student?.user?.name ?? '—'}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      <code className="bg-slate-100 px-1 py-0.5 rounded">{e.student?.student_number}</code>
                    </div>
                  </TD>
                  <TD className="whitespace-nowrap text-slate-700">{e.academic_year?.name ?? '—'}</TD>
                  <TD>{e.department?.name ? <Badge tone="indigo">{e.department.name}</Badge> : '—'}</TD>
                  <TD>{e.specialty?.name ? <Badge tone="fuchsia">{e.specialty.name}</Badge> : <span className="text-slate-400 italic text-xs">tronc commun</span>}</TD>
                  <TD>{e.level?.name ? <Badge tone="sky">{e.level.name}</Badge> : '—'}</TD>
                  <TD>
                    {e.class_group?.name ? (
                      <Badge tone="emerald">{e.class_group.name}</Badge>
                    ) : (
                      <span className="text-slate-400 italic text-xs">non assigné</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone={STATUS_TONES[e.status] ?? 'slate'}>
                      {STATUS_OPTIONS.find((s) => s.value === e.status)?.label ?? e.status}
                    </Badge>
                  </TD>
                  {canManage && (
                    <TD className="text-right">
                      <div className="inline-flex gap-2">
                        <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(e)}>Modifier</Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          icon={Trash2}
                          onClick={() => handleDelete(e)}
                          loading={deleteMutation.isPending && deleteMutation.variables === e.id}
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
