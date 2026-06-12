import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { ClipboardList, Plus, Trash2, ArrowRight, CheckCircle2 } from 'lucide-react'
import {
  listAssignments,
  deleteAssignment,
} from './api'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import Card, { CardBody } from '../../ui/Card'
import Badge from '../../ui/Badge'
import { Select } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'
import NewAssignmentModal from './NewAssignmentModal'

const STATUS_LABELS = {
  draft: 'Brouillon',
  submitted: 'À valider',
  published: 'Publié',
}
const STATUS_TONES = {
  draft: 'slate',
  submitted: 'amber',
  published: 'emerald',
}

const TYPE_LABELS = {
  devoir: 'Devoir',
  examen: 'Examen',
  controle: 'Contrôle',
  tp: 'TP',
}
const TYPE_TONES = {
  devoir: 'sky',
  examen: 'red',
  controle: 'amber',
  tp: 'indigo',
}

function formatDate(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function AssignmentsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isAdmin = roles.includes('admin')
  const isAgent = roles.includes('agent')
  const isTeacher = roles.includes('teacher')

  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showNew, setShowNew] = useState(false)
  // Agents land on the "À valider" tab by default — that's their daily inbox.
  const [statusFilter, setStatusFilter] = useState(isAgent && !isAdmin ? 'submitted' : '')

  const { data, isLoading, error } = useQuery({
    queryKey: ['assignments', { page, status: statusFilter }],
    queryFn: () => listAssignments({ page, status: statusFilter || undefined }),
    placeholderData: keepPreviousData,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteAssignment,
    onSuccess: () => {
      notifySuccess('Devoir supprimé.')
      queryClient.invalidateQueries({ queryKey: ['assignments'] })
    },
    onError: (err) => notifyError(err),
  })

  async function handleDelete(a) {
    const ok = await confirm({
      title: 'Supprimer ce devoir ?',
      message: `« ${a.title} » et ses notes seront définitivement supprimés.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(a.id)
  }

  const items = data?.data ?? []
  const canCreate = isAdmin || isTeacher
  // Teacher can delete only their own draft. Admin can delete anything. Agent can't delete.
  const canDelete = (a) => isAdmin
    || (isTeacher && a.teacher_id === user?.id && a.status === 'draft')

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <PageHeader
        title="Devoirs et notes"
        description="Créez des devoirs/examens, saisissez les notes et publiez-les aux étudiants."
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              aria-label="Filtrer par statut"
            >
              <option value="">Tous les statuts</option>
              <option value="draft">Brouillons</option>
              <option value="submitted">À valider</option>
              <option value="published">Publiés</option>
            </Select>
            {canCreate && (
              <Button variant="accent" icon={Plus} onClick={() => setShowNew(true)}>
                Nouveau devoir
              </Button>
            )}
          </div>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title="Aucun devoir."
          description={canCreate ? 'Cliquez « Nouveau devoir » pour commencer.' : null}
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((a) => (
              <Card key={a.id}>
                <CardBody>
                  <div className="flex items-start gap-3 mb-3">
                    <Badge tone={TYPE_TONES[a.type] ?? 'slate'}>
                      {TYPE_LABELS[a.type] ?? a.type}
                    </Badge>
                    <Badge tone={STATUS_TONES[a.status] ?? 'slate'}>
                      {a.status === 'published' && <CheckCircle2 size={12} className="inline mr-1" />}
                      {STATUS_LABELS[a.status] ?? a.status}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-slate-800 leading-snug line-clamp-2">{a.title}</h3>

                  <dl className="mt-3 text-sm space-y-1.5">
                    <div className="flex items-baseline gap-2">
                      <dt className="text-slate-500 w-20 shrink-0">Matière</dt>
                      <dd className="text-slate-800 font-medium truncate flex-1">{a.subject?.name ?? '—'}</dd>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <dt className="text-slate-500 w-20 shrink-0">Groupe</dt>
                      <dd className="text-slate-800 font-medium truncate flex-1">{a.class_group?.name ?? '—'}</dd>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <dt className="text-slate-500 w-20 shrink-0">Date</dt>
                      <dd className="text-slate-800 font-medium truncate flex-1">{formatDate(a.due_date)}</dd>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <dt className="text-slate-500 w-20 shrink-0">Note max</dt>
                      <dd className="text-slate-800 font-medium truncate flex-1">{Number(a.max_score)}</dd>
                    </div>
                    {typeof a.grades_count === 'number' && (
                      <div className="flex items-baseline gap-2">
                        <dt className="text-slate-500 w-20 shrink-0">Notées</dt>
                        <dd className="text-slate-600 truncate flex-1 text-xs">
                          {a.grades_count} étudiant{a.grades_count > 1 ? 's' : ''}
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-4 flex gap-2">
                    <Link
                      to={`/assignments/${a.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-brand-700 bg-brand-50 border border-brand-100 hover:bg-brand-100"
                    >
                      {(isAdmin || (isTeacher && a.teacher_id === user?.id && a.status === 'draft'))
                        ? 'Saisir les notes' : 'Voir le détail'} <ArrowRight size={16} />
                    </Link>
                    {canDelete(a) && (
                      <Button
                        variant="ghost"
                        icon={Trash2}
                        onClick={() => handleDelete(a)}
                        loading={deleteMutation.isPending && deleteMutation.variables === a.id}
                        className="text-red-600 hover:bg-red-50 px-3"
                        aria-label="Supprimer"
                      >
                        <span className="sr-only">Supprimer</span>
                      </Button>
                    )}
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

      {showNew && (
        <NewAssignmentModal onClose={() => setShowNew(false)} />
      )}
    </div>
  )
}
