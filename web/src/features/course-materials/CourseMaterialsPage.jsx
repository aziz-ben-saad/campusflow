import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { BookOpen, Plus, Trash2, ArrowRight, Paperclip } from 'lucide-react'
import {
  listCourseMaterials,
  listMyCourseMaterials,
  deleteCourseMaterial,
} from './api'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'
import UploadCourseMaterialModal from './UploadCourseMaterialModal'

// Deterministic palette pick based on the subject id/code so the same matière
// always gets the same color across pages.
const PALETTES = [
  { bg: 'bg-pink-500', text: 'text-white' },
  { bg: 'bg-emerald-500', text: 'text-white' },
  { bg: 'bg-brand-500', text: 'text-white' },
  { bg: 'bg-brand-500', text: 'text-white' },
  { bg: 'bg-amber-500', text: 'text-white' },
  { bg: 'bg-rose-500', text: 'text-white' },
  { bg: 'bg-brand-500', text: 'text-white' },
  { bg: 'bg-teal-500', text: 'text-white' },
  { bg: 'bg-brand-500', text: 'text-white' },
  { bg: 'bg-orange-500', text: 'text-white' },
]

function paletteFor(seed) {
  const s = String(seed ?? '')
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return PALETTES[h % PALETTES.length]
}

function teacherInitials(material) {
  const name = (material.teacher?.name ?? '').trim()
  if (!name) return '?'
  const parts = name.split(/\s+/)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function MaterialCard({ material, canDelete, onDelete, isDeleting }) {
  const palette = paletteFor(material.teacher?.id ?? material.teacher?.name ?? material.teacher_id)
  const initials = teacherInitials(material)
  const subjectName = material.subject?.name ?? '—'

  return (
    <article className="bg-white border border-slate-200 rounded-xl shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden">
      <header className="p-4 flex items-start gap-4">
        <div
          className={[
            'w-20 h-20 rounded-md grid place-items-center text-2xl font-bold shrink-0',
            palette.bg,
            palette.text,
          ].join(' ')}
          aria-hidden="true"
          title={material.teacher?.name ?? ''}
        >
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800 leading-snug line-clamp-2">
            {subjectName}
          </h3>
          {material.title && (
            <p className="text-xs text-slate-500 mt-0.5 truncate">{material.title}</p>
          )}
          <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
            <span>📅</span>
            <span>{formatDateTime(material.created_at)}</span>
          </div>
        </div>
      </header>

      <div className="px-4 pb-4 text-sm space-y-1.5">
        <div className="flex items-baseline gap-2">
          <span className="text-slate-500 w-24 shrink-0">Période</span>
          <span className="text-slate-800 font-medium text-right flex-1 truncate">
            {material.period ?? '—'}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-slate-500 w-24 shrink-0">Enseignant</span>
          <span className="text-slate-800 font-medium text-right flex-1 truncate">
            {material.teacher?.name ?? '—'}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-slate-500 w-24 shrink-0">Classe</span>
          <span className="text-slate-800 font-medium text-right flex-1 truncate">
            {material.class_group?.name ?? '—'}
          </span>
        </div>
        {typeof material.documents_count === 'number' && (
          <div className="flex items-baseline gap-2 pt-1">
            <span className="text-slate-500 w-24 shrink-0">Documents</span>
            <span className="text-slate-600 text-right flex-1 truncate text-xs flex items-center justify-end gap-1">
              <Paperclip size={11} aria-hidden="true" />
              {material.documents_count} fichier{material.documents_count > 1 ? 's' : ''}
            </span>
          </div>
        )}
      </div>

      <footer className="px-4 pb-4 mt-auto flex gap-2">
        <Link
          to={`/course-materials/${material.id}`}
          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-medium text-brand-700 bg-brand-50 border border-brand-100 hover:bg-brand-100 transition-colors"
        >
          Afficher <ArrowRight size={16} />
        </Link>
        {canDelete && (
          <Button
            variant="ghost"
            icon={Trash2}
            onClick={onDelete}
            loading={isDeleting}
            className="text-red-600 hover:bg-red-50 px-3"
            aria-label="Supprimer"
          >
            <span className="sr-only">Supprimer</span>
          </Button>
        )}
      </footer>
    </article>
  )
}

export default function CourseMaterialsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isTeacher = roles.includes('teacher')
  const isStaff = roles.includes('admin') || roles.includes('agent')
  const isStudent = roles.includes('student') && !isTeacher && !isStaff

  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [showUpload, setShowUpload] = useState(false)

  const queryKey = isStudent ? ['me', 'course-materials', { page }] : ['course-materials', { page }]
  const queryFn = isStudent
    ? () => listMyCourseMaterials({ page })
    : () => listCourseMaterials({ page })

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn,
    placeholderData: keepPreviousData,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCourseMaterial,
    onSuccess: () => {
      notifySuccess('Support supprimé.')
      queryClient.invalidateQueries({ queryKey: ['course-materials'] })
    },
    onError: (err) => notifyError(err),
  })

  async function handleDelete(material) {
    const ok = await confirm({
      title: 'Supprimer ce support ?',
      message: `« ${material.title} » sera retiré du dossier des étudiants.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(material.id)
  }

  const materials = data?.data ?? []
  const canUpload = isTeacher || isStaff
  const canDelete = (m) => isStaff || (isTeacher && m.teacher_id === user?.id)

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl">
      <PageHeader
        title="Supports de cours"
        description={
          isStudent
            ? 'Documents partagés par vos enseignants pour vos groupes.'
            : 'Envoyez et gérez les documents partagés avec vos étudiants.'
        }
        actions={
          canUpload && (
            <Button variant="accent" icon={Plus} onClick={() => setShowUpload(true)}>
              Envoyer un cours
            </Button>
          )
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && materials.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title="Aucun support disponible."
          description={
            isStudent
              ? 'Vos enseignants n\'ont pas encore partagé de documents pour vos groupes.'
              : 'Cliquez « Envoyer un cours » pour partager votre premier document.'
          }
        />
      )}

      {!isLoading && !error && materials.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {materials.map((m) => (
              <MaterialCard
                key={m.id}
                material={m}
                canDelete={canDelete(m)}
                onDelete={() => handleDelete(m)}
                isDeleting={deleteMutation.isPending && deleteMutation.variables === m.id}
              />
            ))}
          </div>
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </>
      )}

      {showUpload && (
        <UploadCourseMaterialModal onClose={() => setShowUpload(false)} />
      )}
    </div>
  )
}
