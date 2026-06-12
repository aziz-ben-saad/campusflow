import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { CalendarDays, MapPin, Clock, X as XIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { listMyEventRegistrations } from './api'
import { unregisterFromEvent } from '../events/api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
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

/**
 * Compute the visual state of a registration row based on the underlying event + status.
 * Order matters: cancelled-by-staff > cancelled-by-self > past > upcoming.
 */
function registrationState(reg) {
  const event = reg.event
  if (event?.cancelled_at) return { label: 'Événement annulé', tone: 'red' }
  if (reg.status === 'cancelled') return { label: 'Désinscrit', tone: 'slate' }
  const isPast = event?.starts_at && new Date(event.starts_at) < new Date()
  if (isPast) return { label: 'Passé', tone: 'slate' }
  return { label: 'À venir', tone: 'emerald' }
}

function RegistrationCard({ registration, onUnregister, isPending }) {
  const event = registration.event
  const state = registrationState(registration)
  const isUpcomingActive = state.label === 'À venir'

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold text-slate-800">{event?.title ?? 'Événement supprimé'}</h3>
              <Badge tone={state.tone}>{state.label}</Badge>
            </div>
            <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
              {event?.starts_at && (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={12} />
                  {formatDateTime(event.starts_at)}
                  {event.ends_at && ` → ${formatDateTime(event.ends_at)}`}
                </span>
              )}
              {event?.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} /> {event.location}
                </span>
              )}
              {registration.registered_at && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} /> Inscrit le {formatDateTime(registration.registered_at)}
                </span>
              )}
            </div>
          </div>
          {isUpcomingActive && event && (
            <Button
              variant="secondary"
              icon={XIcon}
              onClick={() => onUnregister(event.id)}
              loading={isPending}
            >
              Se désinscrire
            </Button>
          )}
        </div>
      </CardHeader>
      {event?.description && (
        <CardBody>
          <p className="text-sm text-slate-600 line-clamp-3 whitespace-pre-wrap">{event.description}</p>
        </CardBody>
      )}
    </Card>
  )
}

export default function MyEventsPage() {
  const queryClient = useQueryClient()
  const confirm = useConfirm()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'event-registrations', { page, statusFilter }],
    queryFn: () => listMyEventRegistrations({
      page,
      perPage: 15,
      status: statusFilter || undefined,
    }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  const unregisterMutation = useMutation({
    mutationFn: (eventId) => unregisterFromEvent(eventId),
    onSuccess: () => {
      notifySuccess('Inscription annulée.')
      queryClient.invalidateQueries({ queryKey: ['me', 'event-registrations'] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => notifyError(err),
  })

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mes événements" />
        <EmptyState
          icon={CalendarDays}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  async function handleUnregister(eventId) {
    const ok = await confirm({
      title: 'Annuler l\'inscription ?',
      message: 'Vous pourrez vous réinscrire tant que l\'événement n\'est pas complet.',
      confirmLabel: 'Confirmer',
    })
    if (ok) unregisterMutation.mutate(eventId)
  }

  const items = data?.data ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <PageHeader
        title="Mes événements"
        description="Vos inscriptions actives et passées."
        actions={
          <div className="flex gap-2">
            <Button
              variant={statusFilter === '' ? 'primary' : 'secondary'}
              onClick={() => { setStatusFilter(''); setPage(1) }}
            >
              Toutes
            </Button>
            <Button
              variant={statusFilter === 'active' ? 'primary' : 'secondary'}
              onClick={() => { setStatusFilter('active'); setPage(1) }}
            >
              Actives
            </Button>
            <Button
              variant={statusFilter === 'cancelled' ? 'primary' : 'secondary'}
              onClick={() => { setStatusFilter('cancelled'); setPage(1) }}
            >
              Annulées
            </Button>
          </div>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && error.response?.status !== 404 && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title="Aucune inscription."
          description={
            <>
              Parcourez les{' '}
              <Link to="/events" className="text-brand-700 underline">événements à venir</Link>
              {' '}pour vous inscrire.
            </>
          }
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-4">
          {items.map((reg) => (
            <RegistrationCard
              key={reg.id}
              registration={reg}
              onUnregister={handleUnregister}
              isPending={unregisterMutation.isPending}
            />
          ))}
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}
