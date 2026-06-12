import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Download, Paperclip, BookOpen, MessageCircle, Minus, Plus, FileText } from 'lucide-react'
import { getCourseMaterial, courseMaterialDocumentUrl } from './api'
import ForumSection from './ForumSection'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

function formatBytes(n) {
  if (!n && n !== 0) return ''
  if (n < 1024) return `${n} o`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} Mo`
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} Go`
}

function CollapsibleCard({ icon: Icon, title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 text-left hover:bg-slate-100 transition-colors"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2 font-semibold text-slate-800">
          {Icon && <Icon size={18} className="text-slate-500" strokeWidth={1.75} />}
          {title}
        </span>
        {open ? <Minus size={16} className="text-slate-500" /> : <Plus size={16} className="text-slate-500" />}
      </button>
      {open && <div className="p-5">{children}</div>}
    </section>
  )
}

function DocumentTile({ materialId, doc }) {
  const isPdf = (doc.mime_type ?? '').includes('pdf')
  const tone = isPdf ? 'bg-red-50 text-red-600 border-red-100' : 'bg-brand-50 text-brand-600 border-brand-100'

  return (
    <a
      href={courseMaterialDocumentUrl(materialId, doc.id)}
      download={doc.original_filename}
      className="flex items-center gap-3 p-3 border border-slate-200 rounded-md hover:border-brand-300 hover:shadow-sm transition group"
    >
      <div className={`p-2.5 rounded border ${tone} shrink-0`}>
        <FileText size={20} strokeWidth={1.75} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium text-brand-700 group-hover:text-brand-800 truncate">
          {doc.original_filename}
        </div>
        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
          <Paperclip size={11} aria-hidden="true" />
          <span>{formatBytes(doc.size_bytes)}</span>
        </div>
      </div>
      <Download size={18} className="text-slate-400 group-hover:text-brand-600 shrink-0" />
    </a>
  )
}

export default function CourseMaterialDetailPage() {
  const { id } = useParams()
  const { data: material, isLoading, error } = useQuery({
    queryKey: ['course-material', id],
    queryFn: () => getCourseMaterial(id),
    retry: false,
  })

  if (isLoading) {
    return <div className="p-6 lg:p-8"><LoadingBlock /></div>
  }
  if (error) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl space-y-4">
        <Link to="/course-materials" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft size={14} /> Retour aux supports
        </Link>
        <ErrorBlock />
      </div>
    )
  }

  const documents = material?.documents ?? []

  return (
    <div className="p-6 lg:p-8 space-y-5 max-w-6xl">
      <Link
        to="/course-materials"
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={14} /> Retour aux supports de cours
      </Link>

      {/* Title + meta strip */}
      <header className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">
          {material.title}
        </h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Matière</div>
            <div className="mt-1 text-slate-800">{material.subject?.name ?? '—'}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Enseignant(e)</div>
            <div className="mt-1 text-slate-800">{material.teacher?.name ?? '—'}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Classe</div>
            <div className="mt-1 text-slate-800">{material.class_group?.name ?? '—'}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Période</div>
            <div className="mt-1 text-slate-800">{material.period ?? '—'}</div>
          </div>
        </div>
      </header>

      {/* Two-column layout: documents + content on the left, forum placeholder on the right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <CollapsibleCard icon={Paperclip} title="Documents du cours">
            {documents.length === 0 ? (
              <p className="text-sm italic text-slate-500">Aucun document attaché.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {documents.map((d) => (
                  <DocumentTile key={d.id} materialId={material.id} doc={d} />
                ))}
              </div>
            )}
          </CollapsibleCard>

          <CollapsibleCard icon={BookOpen} title="Contenu">
            {material.description ? (
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {material.description}
              </p>
            ) : (
              <p className="text-sm italic text-slate-500">Aucun contenu fourni.</p>
            )}
          </CollapsibleCard>
        </div>

        <aside className="space-y-5">
          <CollapsibleCard icon={MessageCircle} title="Forum">
            <ForumSection materialId={material.id} materialTeacherId={material.teacher_id} />
          </CollapsibleCard>
        </aside>
      </div>
    </div>
  )
}
