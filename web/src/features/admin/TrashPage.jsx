import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Trash2, RotateCcw, Newspaper, CalendarDays } from 'lucide-react'
import { listNews, restoreNews } from '../news/api'
import { listEvents, restoreEvent } from '../events/api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/**
 * Admin-only recycle bin: shows soft-deleted news + events with a one-click
 * restore. Backed by ?filter=trashed on /api/news and /api/events.
 */
export default function TrashPage() {
  const queryClient = useQueryClient()

  const newsQ = useQuery({
    queryKey: ['news', { filter: 'trashed' }],
    queryFn: () => listNews({ filter: 'trashed', perPage: 100 }),
  })
  const eventsQ = useQuery({
    queryKey: ['events', { filter: 'trashed' }],
    queryFn: () => listEvents({ filter: 'trashed', perPage: 100 }),
  })

  const restoreNewsM = useMutation({
    mutationFn: restoreNews,
    onSuccess: () => {
      notifySuccess('Actualité restaurée.')
      queryClient.invalidateQueries({ queryKey: ['news'] })
    },
    onError: (err) => notifyError(err),
  })
  const restoreEventM = useMutation({
    mutationFn: restoreEvent,
    onSuccess: () => {
      notifySuccess('Événement restauré.')
      queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (err) => notifyError(err),
  })

  const trashedNews = newsQ.data?.data ?? []
  const trashedEvents = eventsQ.data?.data ?? []
  const totalTrashed = trashedNews.length + trashedEvents.length

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Corbeille"
        description="Actualités et événements supprimés. Restaurez en un clic ; rien n'est encore effacé définitivement."
        actions={<Badge tone="slate">{totalTrashed} élément{totalTrashed > 1 ? 's' : ''}</Badge>}
      />

      {(newsQ.isLoading || eventsQ.isLoading) && <LoadingBlock />}
      {(newsQ.error || eventsQ.error) && <ErrorBlock />}

      {!newsQ.isLoading && !eventsQ.isLoading && totalTrashed === 0 && (
        <EmptyState
          icon={Trash2}
          title="La corbeille est vide."
          description="Aucune actualité ou événement supprimé pour le moment."
        />
      )}

      {trashedNews.length > 0 && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <Newspaper size={18} className="text-brand-600" /> Actualités supprimées
              <Badge tone="sky">{trashedNews.length}</Badge>
            </h3>
          </CardHeader>
          <CardBody className="p-0">
            <ul className="divide-y divide-slate-100">
              {trashedNews.map((n) => (
                <li key={n.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-800 truncate">{n.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Supprimée le {formatDateTime(n.deleted_at ?? n.updated_at)}
                      {n.author?.name && <span> · par {n.author.name}</span>}
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant="primary"
                    icon={RotateCcw}
                    loading={restoreNewsM.isPending && restoreNewsM.variables === n.id}
                    onClick={() => restoreNewsM.mutate(n.id)}
                  >
                    Restaurer
                  </Button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {trashedEvents.length > 0 && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <CalendarDays size={18} className="text-emerald-600" /> Événements supprimés
              <Badge tone="emerald">{trashedEvents.length}</Badge>
            </h3>
          </CardHeader>
          <CardBody className="p-0">
            <ul className="divide-y divide-slate-100">
              {trashedEvents.map((e) => (
                <li key={e.id} className="px-5 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-800 truncate">{e.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Supprimé le {formatDateTime(e.deleted_at ?? e.updated_at)}
                      {e.starts_at && <span> · prévu le {formatDateTime(e.starts_at)}</span>}
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant="primary"
                    icon={RotateCcw}
                    loading={restoreEventM.isPending && restoreEventM.variables === e.id}
                    onClick={() => restoreEventM.mutate(e.id)}
                  >
                    Restaurer
                  </Button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
