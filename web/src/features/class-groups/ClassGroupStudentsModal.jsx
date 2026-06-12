import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Users2, Download } from 'lucide-react'
import { listClassGroupStudents, classGroupStudentsExportUrl } from './api'
import { listAcademicYears } from '../academic-years/api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import Pagination from '../../ui/Pagination'
import { Field, Select } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

/**
 * Admin/agent modal: list of students enrolled in a class group, with an
 * optional academic-year filter (Enrollment is historized).
 */
export default function ClassGroupStudentsModal({ classGroup, onClose }) {
  const [page, setPage] = useState(1)
  const [academicYearId, setAcademicYearId] = useState(
    classGroup.academic_year_id ? String(classGroup.academic_year_id) : '',
  )

  const yearsQ = useQuery({
    queryKey: ['academic-years', { perPage: 100 }],
    queryFn: () => listAcademicYears({ perPage: 100 }),
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['class-group-students', classGroup.id, { page, academicYearId }],
    queryFn: () => listClassGroupStudents({
      id: classGroup.id,
      page,
      perPage: 15,
      academicYearId: academicYearId ? Number(academicYearId) : undefined,
    }),
    placeholderData: keepPreviousData,
  })

  const students = data?.data ?? []
  const years = yearsQ.data?.data ?? []

  return (
    <Modal open={true} onClose={onClose} title={`Étudiants — ${classGroup.name}`} size="xl">
      <div className="space-y-4">
        <div className="flex items-end gap-3">
          <Field label="Année académique" hint="Filtrer par année (laisser vide = toutes les inscriptions historiques).">
            <Select
              value={academicYearId}
              onChange={(e) => { setAcademicYearId(e.target.value); setPage(1) }}
            >
              <option value="">Toutes</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>{y.name}</option>
              ))}
            </Select>
          </Field>
          {data?.meta?.total !== undefined && (
            <div className="ml-auto text-sm text-slate-600">
              <Badge tone="indigo">{data.meta.total} étudiant{data.meta.total > 1 ? 's' : ''}</Badge>
            </div>
          )}
          <a
            href={classGroupStudentsExportUrl(classGroup.id, {
              academicYearId: academicYearId ? Number(academicYearId) : undefined,
            })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 hover:bg-emerald-100"
            aria-label="Exporter la liste en CSV"
            download
          >
            <Download size={14} /> Exporter CSV
          </a>
        </div>

        {isLoading && <LoadingBlock />}
        {error && <ErrorBlock />}

        {!isLoading && !error && students.length === 0 && (
          <EmptyState
            icon={Users2}
            title="Aucun étudiant."
            description="Aucun étudiant n'est inscrit dans cette classe pour le filtre courant."
          />
        )}

        {!isLoading && !error && students.length > 0 && (
          <>
            <ul className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {students.map((s) => (
                <li key={s.id} className="px-4 py-2.5 flex items-center gap-3">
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
            <Pagination meta={data?.meta} onPageChange={setPage} />
          </>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={onClose}>Fermer</Button>
        </div>
      </div>
    </Modal>
  )
}
