import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Trophy, Award, FileText } from 'lucide-react'
import { listMyGrades } from '../assignments/api'
import PageHeader from '../../ui/PageHeader'
import Badge from '../../ui/Badge'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const TYPE_LABELS = {
  devoir: 'Devoir',
  examen: 'Examen',
  controle: 'Contrôle',
  tp: 'TP',
}

function scoreTone(score, max) {
  if (score == null) return 'slate'
  const ratio = Number(score) / Number(max || 20)
  if (ratio >= 0.7) return 'emerald'
  if (ratio >= 0.5) return 'amber'
  return 'red'
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

export default function MyGradesPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'grades', { page }],
    queryFn: () => listMyGrades({ page, perPage: 50 }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  // Group by subject for display. Stable identity via the data array — avoids
  // the `data?.data ?? []` fallback creating a fresh array on each render.
  const bySubject = useMemo(() => {
    const groups = new Map()
    for (const g of data?.data ?? []) {
      const subject = g.assignment?.subject
      const key = subject?.id ?? 'unknown'
      if (!groups.has(key)) {
        groups.set(key, { subject, grades: [] })
      }
      groups.get(key).grades.push(g)
    }
    return Array.from(groups.values())
  }, [data])

  const grades = data?.data ?? []

  // Subject averages.
  const subjectAvg = (g) => {
    const scored = g.grades.filter((x) => x.score != null)
    if (scored.length === 0) return null
    const total = scored.reduce((s, x) => s + Number(x.score), 0)
    return (total / scored.length).toFixed(2)
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Mes notes"
        description="Notes publiées par vos enseignants, regroupées par matière."
        actions={
          <Link
            to="/me/bulletin"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors"
          >
            <FileText size={16} /> Bulletin (PDF)
          </Link>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && error.response?.status !== 404 && <ErrorBlock />}

      {!isLoading && !error && grades.length === 0 && (
        <EmptyState
          icon={Trophy}
          title="Aucune note publiée."
          description="Aucune note n'a encore été publiée pour vos devoirs."
        />
      )}

      {!isLoading && !error && grades.length > 0 && (
        <>
          <div className="space-y-4">
            {bySubject.map(({ subject, grades }) => (
              <Card key={subject?.id ?? 'unknown'}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Award size={16} className="text-brand-500" strokeWidth={1.75} />
                      <h3 className="font-semibold text-slate-800">{subject?.name ?? 'Matière inconnue'}</h3>
                      {subject?.code && (
                        <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">{subject.code}</code>
                      )}
                    </div>
                    {subjectAvg({ grades }) && (
                      <div className="text-sm">
                        <span className="text-slate-500">Moyenne :</span>{' '}
                        <span className="font-semibold text-slate-800">{subjectAvg({ grades })}</span>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardBody className="!pt-0">
                  <ul className="divide-y divide-slate-100">
                    {grades.map((g) => {
                      const a = g.assignment
                      const max = Number(a?.max_score ?? 20)
                      return (
                        <li key={g.id} className="py-3 flex items-center gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-slate-800 truncate">
                              {a?.title ?? '—'}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              {a?.type && <Badge tone="slate">{TYPE_LABELS[a.type] ?? a.type}</Badge>}
                              {a?.due_date && <span>· {formatDate(a.due_date)}</span>}
                              {a?.teacher?.name && <span>· {a.teacher.name}</span>}
                            </div>
                            {g.comment && (
                              <p className="text-xs italic text-slate-600 mt-1">{g.comment}</p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-2xl font-bold text-slate-800">
                              {g.score != null ? Number(g.score).toFixed(2) : '—'}
                              <span className="text-sm font-medium text-slate-400 ml-1">/ {max}</span>
                            </div>
                            <Badge tone={scoreTone(g.score, max)}>
                              {g.score != null
                                ? `${((Number(g.score) / max) * 100).toFixed(0)}%`
                                : 'non noté'}
                            </Badge>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </CardBody>
              </Card>
            ))}
          </div>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}
    </div>
  )
}
