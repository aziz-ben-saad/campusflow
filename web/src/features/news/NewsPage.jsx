import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Newspaper, Plus, Edit2, Trash2, Calendar } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { listNews, createNews, updateNews, deleteNews } from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Cover from '../../ui/Cover'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import Modal from '../../ui/Modal'
import { Field, Input, Textarea, Select } from '../../ui/Field'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function emptyDraft() {
  return { title: '', excerpt: '', body: '', published_at: '' }
}

function NewsFormModal({ news, onClose }) {
  const queryClient = useQueryClient()
  const isEdit = Boolean(news?.id)
  const [form, setForm] = useState(() => {
    if (!news) return emptyDraft()
    return {
      title: news.title ?? '',
      excerpt: news.excerpt ?? '',
      body: news.body ?? '',
      // Convert ISO to datetime-local format (YYYY-MM-DDTHH:MM).
      published_at: news.published_at ? new Date(news.published_at).toISOString().slice(0, 16) : '',
    }
  })
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title,
        excerpt: form.excerpt || null,
        body: form.body,
        published_at: form.published_at ? new Date(form.published_at).toISOString() : null,
      }
      if (isEdit) return updateNews(news.id, payload)
      return createNews(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['news'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
    },
  })

  function submit(e) {
    e.preventDefault()
    setErrors({})
    mutation.mutate()
  }

  return (
    <Modal open={true} onClose={onClose} title={isEdit ? "Modifier l'actualité" : 'Nouvelle actualité'} size="xl">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Titre" required error={errors.title}>
          <Input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            maxLength={200}
            placeholder="Ex : Reprise des cours après les vacances"
          />
        </Field>

        <Field label="Résumé" hint="Affiché dans la liste (optionnel, max 500 caractères)." error={errors.excerpt}>
          <Textarea
            value={form.excerpt}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            rows={2}
            maxLength={500}
          />
        </Field>

        <Field label="Contenu" required error={errors.body}>
          <Textarea
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            rows={8}
          />
        </Field>

        <Field
          label="Date de publication"
          hint="Laisser vide pour conserver en brouillon. Date future = publication programmée."
          error={errors.published_at}
        >
          <Input
            type="datetime-local"
            value={form.published_at}
            onChange={(e) => setForm({ ...form, published_at: e.target.value })}
          />
        </Field>

        {mutation.error && !Object.keys(errors).length && (
          <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
            {mutation.error?.response?.data?.message ?? 'Échec de l\'enregistrement.'}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
            Annuler
          </Button>
          <Button variant="primary" type="submit" loading={mutation.isPending}>
            {isEdit ? 'Enregistrer' : 'Créer'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function NewsItem({ news, isStaff, onEdit, onDelete }) {
  const isDraft = news.is_draft
  const isFuture = !isDraft && !news.is_published
  return (
    <Card className="overflow-hidden card-hover">
      <Cover seed={`news-${news.id}`} icon={Newspaper} height="h-32" alt="" />
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold text-slate-800">{news.title}</h3>
              {isDraft && <Badge tone="amber">Brouillon</Badge>}
              {isFuture && <Badge tone="indigo">Programmée</Badge>}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
              {news.published_at && (
                <>
                  <Calendar size={12} className="inline" />
                  <span>{formatDateTime(news.published_at)}</span>
                </>
              )}
              {news.author?.name && (
                <>
                  <span>·</span>
                  <span>par {news.author.name}</span>
                </>
              )}
            </div>
          </div>
          {isStaff && (
            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => onEdit(news)}
                className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                aria-label="Modifier"
              >
                <Edit2 size={16} />
              </button>
              <button
                onClick={() => onDelete(news)}
                className="p-1.5 rounded text-red-600 hover:bg-red-50"
                aria-label="Supprimer"
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardBody>
        {news.excerpt && (
          <p className="text-sm text-slate-600 italic mb-3">{news.excerpt}</p>
        )}
        <div className="text-sm text-slate-700 whitespace-pre-wrap">{news.body}</div>
      </CardBody>
    </Card>
  )
}

export default function NewsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isStaff = roles.includes('admin') || roles.includes('agent')

  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | newsObject

  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['news', { page, filter }],
    queryFn: () => listNews({ page, perPage: 10, filter: filter || undefined }),
    placeholderData: keepPreviousData,
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteNews(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['news'] }),
  })

  function handleDelete(news) {
    if (window.confirm(`Supprimer "${news.title}" ?`)) {
      deleteMutation.mutate(news.id)
    }
  }

  const items = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <PageHeader
        title="Actualités"
        description={
          isStaff
            ? "Gérez les actualités publiées sur la plateforme."
            : 'Dernières actualités de la scolarité.'
        }
        actions={
          <div className="flex gap-2">
            {isStaff && (
              <Select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1) }}>
                <option value="">Toutes</option>
                <option value="published">Publiées</option>
                <option value="drafts">Brouillons</option>
                <option value="scheduled">Programmées</option>
              </Select>
            )}
            {isStaff && (
              <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
                Nouvelle
              </Button>
            )}
          </div>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={Newspaper}
          title="Aucune actualité."
          description={isStaff ? 'Aucune actualité ne correspond au filtre.' : 'Pas d\'actualité publiée pour le moment.'}
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-4">
          {items.map((n) => (
            <NewsItem
              key={n.id}
              news={n}
              isStaff={isStaff}
              onEdit={(news) => setEditing(news)}
              onDelete={handleDelete}
            />
          ))}
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </div>
      )}

      {editing && (
        <NewsFormModal
          news={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
