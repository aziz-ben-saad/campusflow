import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import {
  CalendarDays, Plus, Edit2, Trash2, X as XIcon, MapPin, Users, Check, Ban,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import {
  listEvents, createEvent, updateEvent, deleteEvent, cancelEvent,
  registerToEvent, unregisterFromEvent,
} from './api'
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
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function emptyForm() {
  return {
    title: '', description: '', location: '',
    starts_at: '', ends_at: '', capacity: 50,
    published_at: '',
  }
}

function isoToLocal(iso) {
  if (!iso) return ''
  return new Date(iso).toISOString().slice(0, 16)
}

function localToIso(localStr) {
  return localStr ? new Date(localStr).toISOString() : null
}

function EventFormModal({ event, onClose }) {
  const queryClient = useQueryClient()
  const isEdit = Boolean(event?.id)
  const [form, setForm] = useState(() => {
    if (!event) return emptyForm()
    return {
      title: event.title ?? '',
      description: event.description ?? '',
      location: event.location ?? '',
      starts_at: isoToLocal(event.starts_at),
      ends_at: isoToLocal(event.ends_at),
      capacity: event.capacity ?? 50,
      published_at: isoToLocal(event.published_at),
    }
  })
  const [errors, setErrors] = useState({})

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: form.title,
        description: form.description,
        location: form.location || null,
        starts_at: localToIso(form.starts_at),
        ends_at: form.ends_at ? localToIso(form.ends_at) : null,
        capacity: Number(form.capacity),
        published_at: form.published_at ? localToIso(form.published_at) : null,
      }
      if (isEdit) return updateEvent(event.id, payload)
      return createEvent(payload)
    },
    onSuccess: () => {
      notifySuccess(isEdit ? 'Événement mis à jour.' : 'Événement créé.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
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
    <Modal open={true} onClose={onClose} title={isEdit ? "Modifier l'événement" : 'Nouvel événement'} size="xl">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Titre" required error={errors.title}>
          <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} />
        </Field>

        <Field label="Description" required error={errors.description}>
          <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={5} />
        </Field>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Lieu" hint="Optionnel." error={errors.location}>
            <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} maxLength={200} placeholder="Ex : Amphi A" />
          </Field>
          <Field label="Capacité" required hint="Nombre maximum d'inscrits." error={errors.capacity}>
            <Input type="number" min={1} max={65535} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Début" required error={errors.starts_at}>
            <Input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          </Field>
          <Field label="Fin" hint="Optionnel." error={errors.ends_at}>
            <Input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          </Field>
        </div>

        <Field label="Date de publication" hint="Vide = brouillon. Date future = publication programmée." error={errors.published_at}>
          <Input type="datetime-local" value={form.published_at} onChange={(e) => setForm({ ...form, published_at: e.target.value })} />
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

function CancelModal({ event, onClose }) {
  const queryClient = useQueryClient()
  const [reason, setReason] = useState('')
  const mutation = useMutation({
    mutationFn: () => cancelEvent(event.id, { reason }),
    onSuccess: () => {
      notifySuccess('Événement annulé. Les inscrits ont été notifiés.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
      onClose()
    },
    onError: (err) => notifyError(err),
  })

  return (
    <Modal open={true} onClose={onClose} title="Annuler l'événement" size="lg">
      <form onSubmit={(e) => { e.preventDefault(); mutation.mutate() }} className="space-y-4">
        <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="font-medium text-slate-800">{event.title}</div>
          <div className="text-xs text-slate-500 mt-0.5">{formatDateTime(event.starts_at)}</div>
        </div>
        <div className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-3">
          <strong>Tous les étudiants inscrits</strong> recevront une notification d'annulation.
        </div>
        <Field label="Raison" hint="Indiquée dans la notification envoyée aux inscrits.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>Annuler</Button>
          <Button variant="danger" type="submit" icon={Ban} loading={mutation.isPending}>Confirmer l'annulation</Button>
        </div>
      </form>
    </Modal>
  )
}

function EventCard({ event, isStaff, isStudent, onEdit, onDelete, onCancel }) {
  const queryClient = useQueryClient()
  const isCancelled = event.is_cancelled
  const isDraft = event.is_draft
  const isFull = event.is_full
  const myStatus = event.my_registration_status
  const isPast = event.starts_at && new Date(event.starts_at) < new Date()

  const registerMutation = useMutation({
    mutationFn: () => registerToEvent(event.id),
    onSuccess: () => {
      notifySuccess('Inscription confirmée.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => {
      if (err?.response?.status === 409) {
        notifyError({ response: { data: { message: 'Cet événement est complet.' } } })
      } else {
        notifyError(err)
      }
    },
  })

  const unregisterMutation = useMutation({
    mutationFn: () => unregisterFromEvent(event.id),
    onSuccess: () => {
      notifySuccess('Inscription annulée.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => notifyError(err),
  })

  const isPending = registerMutation.isPending || unregisterMutation.isPending

  return (
    <Card className={`overflow-hidden card-hover ${isCancelled ? 'opacity-70' : ''}`}>
      <Link to={`/events/${event.id}`} aria-label={`Voir ${event.title}`}>
        <Cover seed={`event-${event.id}`} icon={CalendarDays} height="h-36" alt="" />
      </Link>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={`/events/${event.id}`} className="text-base font-semibold text-slate-800 hover:text-brand-700 hover:underline">
                {event.title}
              </Link>
              {isCancelled && <Badge tone="red">Annulé</Badge>}
              {isDraft && <Badge tone="amber">Brouillon</Badge>}
              {!isCancelled && !isDraft && isFull && <Badge tone="red">Complet</Badge>}
              {myStatus === 'active' && !isCancelled && <Badge tone="emerald">Inscrit</Badge>}
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={12} />
                {formatDateTime(event.starts_at)}
                {event.ends_at && ` → ${formatDateTime(event.ends_at)}`}
              </span>
              {event.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} /> {event.location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Users size={12} /> {event.registered_count ?? 0} / {event.capacity}
              </span>
            </div>
          </div>
          {isStaff && (
            <div className="flex gap-1 shrink-0">
              <button
                onClick={() => onEdit(event)}
                className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                aria-label={`Modifier ${event.title}`}
                disabled={isCancelled}
              >
                <Edit2 size={16} />
              </button>
              {!isCancelled && (
                <button
                  onClick={() => onCancel(event)}
                  className="p-1.5 rounded text-amber-700 hover:bg-amber-50"
                  aria-label={`Annuler ${event.title}`}
                  title="Annuler (notifie les inscrits)"
                >
                  <Ban size={16} />
                </button>
              )}
              <button
                onClick={() => onDelete(event)}
                className="p-1.5 rounded text-red-600 hover:bg-red-50"
                aria-label={`Supprimer ${event.title}`}
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardBody>
        <div className="text-sm text-slate-700 whitespace-pre-wrap">{event.description}</div>
        {isStudent && !isCancelled && !isDraft && !isPast && (
          <div className="mt-4 pt-3 border-t border-slate-200 flex justify-end">
            {myStatus === 'active' ? (
              <Button
                variant="secondary"
                icon={XIcon}
                onClick={() => unregisterMutation.mutate()}
                loading={isPending}
              >
                Se désinscrire
              </Button>
            ) : (
              <Button
                variant="success"
                icon={Check}
                onClick={() => registerMutation.mutate()}
                loading={isPending}
                disabled={isFull}
              >
                {isFull ? 'Complet' : "S'inscrire"}
              </Button>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export default function EventsPage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isStaff = roles.includes('admin') || roles.includes('agent')
  const isStudent = roles.includes('student')

  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [filter, setFilter] = useState('')
  const [editing, setEditing] = useState(null) // null | 'new' | event
  const [cancelling, setCancelling] = useState(null)

  const { data, isLoading, error } = useQuery({
    queryKey: ['events', { page, filter }],
    queryFn: () => listEvents({ page, perPage: 10, filter: filter || undefined }),
    placeholderData: keepPreviousData,
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteEvent(id),
    onSuccess: () => {
      notifySuccess('Événement supprimé.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => notifyError(err),
  })

  async function handleDelete(event) {
    const ok = await confirm({
      title: 'Supprimer cet événement ?',
      message: `« ${event.title} » sera supprimé définitivement avec toutes ses inscriptions. Pour notifier les inscrits, utilisez plutôt « Annuler ».`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(event.id)
  }

  const items = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <PageHeader
        title="Événements"
        description={isStaff ? 'Gérez les événements et les inscriptions.' : 'Événements à venir — inscrivez-vous en un clic.'}
        actions={
          <div className="flex gap-2">
            {isStaff && (
              <Select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1) }}>
                <option value="">Tous</option>
                <option value="published">Publiés</option>
                <option value="drafts">Brouillons</option>
                <option value="cancelled">Annulés</option>
              </Select>
            )}
            {isStaff && (
              <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
                Nouvel événement
              </Button>
            )}
          </div>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="Aucun événement."
          description={isStaff ? 'Aucun événement ne correspond au filtre.' : 'Pas d\'événement à venir pour le moment.'}
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-4">
          {items.map((e) => (
            <EventCard
              key={e.id}
              event={e}
              isStaff={isStaff}
              isStudent={isStudent}
              onEdit={(ev) => setEditing(ev)}
              onDelete={handleDelete}
              onCancel={(ev) => setCancelling(ev)}
            />
          ))}
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </div>
      )}

      {editing && (
        <EventFormModal
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {cancelling && <CancelModal event={cancelling} onClose={() => setCancelling(null)} />}
    </div>
  )
}
