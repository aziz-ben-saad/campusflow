import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Users2 } from 'lucide-react'
import { listMyTeacherStudents, getMyTeacher } from './teacherApi'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody } from '../../ui/Card'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { Field, Select } from '../../ui/Field'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

export default function MyTeacherStudentsPage() {
  const [page, setPage] = useState(1)
  const [classGroupId, setClassGroupId] = useState('')

  // Pull the dossier to populate the class filter — same data the dossier page uses.
  const dossierQ = useQuery({
    queryKey: ['me', 'teacher'],
    queryFn: getMyTeacher,
    retry: false,
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'teacher-students', { page, classGroupId }],
    queryFn: () => listMyTeacherStudents({
      page,
      perPage: 15,
      classGroupId: classGroupId ? Number(classGroupId) : undefined,
    }),
    placeholderData: keepPreviousData,
  })

  const students = data?.data ?? []
  const teachingClasses = dossierQ.data?.teaching_in_classes ?? []

  return (
    <div className="p-6 lg:p-8 space-y-5 max-w-5xl">
      <PageHeader
        title="Mes étudiants"
        description="Tous les étudiants des classes qui suivent vos matières."
      />

      <Card>
        <CardBody>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Classe" hint="Filtrer la liste à une seule classe (optionnel).">
              <Select
                value={classGroupId}
                onChange={(e) => { setClassGroupId(e.target.value); setPage(1) }}
                disabled={dossierQ.isLoading}
              >
                <option value="">Toutes mes classes</option>
                {teachingClasses.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
            {data?.meta?.total !== undefined && (
              <div className="ml-auto text-sm">
                <Badge tone="indigo">{data.meta.total} étudiant{data.meta.total > 1 ? 's' : ''}</Badge>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && students.length === 0 && (
        <EmptyState
          icon={Users2}
          title="Aucun étudiant."
          description="Aucun étudiant n'est inscrit dans les classes qui suivent vos matières pour le filtre courant."
        />
      )}

      {!isLoading && !error && students.length > 0 && (
        <>
          <Card>
            <ul className="divide-y divide-slate-100">
              {students.map((s) => (
                <li key={s.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-800 truncate">{s.user?.name ?? '—'}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-2">
                      <span>N° {s.student_number}</span>
                      {s.cin && <span>· CIN {s.cin}</span>}
                      {s.user?.email && <span className="truncate">· {s.user.email}</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
