import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react'
import { listAcademicYears } from '../academic-years/api'
import { listDepartments } from '../departments/api'
import { listSpecialties } from '../specialties/api'
import { listLevels } from '../levels/api'
import { distributeClassGroups } from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Button from '../../ui/Button'
import { Field, Select } from '../../ui/Field'
import { ErrorBlock } from '../../ui/Loading'

export default function DistributeGroupsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [academicYearId, setAcademicYearId] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [specialtyId, setSpecialtyId] = useState('')
  const [levelId, setLevelId] = useState('')
  const [force, setForce] = useState(false)

  const yearsQuery = useQuery({
    queryKey: ['academic-years', 'all'],
    queryFn: () => listAcademicYears({ perPage: 100 }),
  })
  const deptsQuery = useQuery({
    queryKey: ['departments', 'all'],
    queryFn: () => listDepartments({ perPage: 100 }),
  })
  const levelsQuery = useQuery({
    queryKey: ['levels', 'all'],
    queryFn: () => listLevels({ perPage: 100 }),
  })
  const specsQuery = useQuery({
    queryKey: ['specialties', { departmentId }],
    queryFn: () =>
      listSpecialties({
        perPage: 100,
        departmentId: departmentId ? Number(departmentId) : undefined,
      }),
    enabled: Boolean(departmentId),
  })

  const distributeMutation = useMutation({
    mutationFn: distributeClassGroups,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['class-groups'] })
    },
  })

  const onSubmit = (e) => {
    e.preventDefault()
    distributeMutation.mutate({
      academicYearId: Number(academicYearId),
      departmentId: Number(departmentId),
      specialtyId: specialtyId ? Number(specialtyId) : null,
      levelId: Number(levelId),
      force,
    })
  }

  const onDepartmentChange = (e) => {
    setDepartmentId(e.target.value)
    setSpecialtyId('')
  }

  const years = yearsQuery.data?.data ?? []
  const depts = deptsQuery.data?.data ?? []
  const levels = levelsQuery.data?.data ?? []
  const specs = specsQuery.data?.data ?? []

  const canSubmit = academicYearId && departmentId && levelId && !distributeMutation.isPending

  const result = distributeMutation.data
  const errorMessage =
    distributeMutation.error?.response?.data?.message ?? 'Échec de la distribution.'

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-3xl">
      <PageHeader
        title="Distribuer les groupes"
        description="Assigne automatiquement les étudiants éligibles à des groupes de classe selon le filtre choisi."
      />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-emerald-50 text-emerald-600">
              <Sparkles size={16} />
            </span>
            <h3 className="text-base font-semibold text-slate-800">
              Paramètres de distribution
            </h3>
          </div>
        </CardHeader>
        <CardBody>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Field label="Année académique" required>
                <Select
                  value={academicYearId}
                  onChange={(e) => setAcademicYearId(e.target.value)}
                >
                  <option value="">— Choisir une année —</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.is_current ? `${y.name} (en cours)` : y.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Niveau" required>
                <Select value={levelId} onChange={(e) => setLevelId(e.target.value)}>
                  <option value="">— Choisir un niveau —</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Département" required>
                <Select value={departmentId} onChange={onDepartmentChange}>
                  <option value="">— Choisir un département —</option>
                  {depts.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Spécialité"
                hint="Optionnel — laisse vide pour tronc commun."
              >
                <Select
                  value={specialtyId}
                  disabled={!departmentId || specsQuery.isLoading}
                  onChange={(e) => setSpecialtyId(e.target.value)}
                >
                  <option value="">
                    {departmentId ? '— Tronc commun (aucune spécialité) —' : "— Choisir d'abord un département —"}
                  </option>
                  {specs.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </Select>
              </Field>
            </div>

            <label className="flex items-start gap-2 text-sm bg-amber-50 border border-amber-200 rounded-md p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={force}
                onChange={(e) => setForce(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <strong className="text-amber-900">Force</strong>
                <span className="text-amber-800"> — réinitialiser les assignations existantes dans ce filtre. À utiliser avec précaution.</span>
              </div>
            </label>

            <div className="flex gap-2">
              <Button type="submit" variant="success" icon={Sparkles} disabled={!canSubmit} loading={distributeMutation.isPending}>
                {distributeMutation.isPending ? 'Distribution…' : 'Distribuer'}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {distributeMutation.isSuccess && result && (
        <div
          className="p-4 border border-emerald-200 bg-emerald-50 rounded-lg flex items-start gap-3"
          role="status"
        >
          <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-emerald-900 font-medium">
              <strong>{result.assigned}</strong> étudiant(s) assigné(s)
              {result.created_groups > 0 && (
                <> — <strong>{result.created_groups}</strong> nouveau(x) groupe(s) créé(s) (taille {result.group_size})</>
              )}
              {result.created_groups === 0 && result.assigned === 0 && (
                <> — rien à faire (aucun étudiant en attente).</>
              )}
            </p>
            <Link
              to="/class-groups"
              className="inline-flex items-center gap-1 text-brand-700 hover:underline text-sm mt-1"
              onClick={(e) => {
                e.preventDefault()
                navigate('/class-groups')
              }}
            >
              Voir les groupes <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {distributeMutation.isError && <ErrorBlock message={errorMessage} />}
    </div>
  )
}
