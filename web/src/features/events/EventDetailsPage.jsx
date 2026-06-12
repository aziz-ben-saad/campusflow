import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft, CalendarDays, MapPin, Users, Clock, Check, X as XIcon, AlertCircle,
} from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { getEvent, registerToEvent, unregisterFromEvent } from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Cover from '../../ui/Cover'
import Badge from '../../ui/Badge'
import Button from '../../ui/Button'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function useCountdown(targetIso) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!targetIso) return
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [targetIso])

  if (!targetIso) return null
  const target = new Date(targetIso)
  const diffMs = target - now
  if (diffMs <= 0) return { passed: true }

  const totalMin = Math.floor(diffMs / 60_000)
  const days = Math.floor(totalMin / (60 * 24))
  const hours = Math.floor((totalMin % (60 * 24)) / 60)
  const mins = totalMin % 60
  return { passed: false, days, hours, mins }
}

function CountdownBlock({ targetIso }) {
  const cd = useCountdown(targetIso)
  if (!cd) return null
  if (cd.passed) {
    return (
      <div className="text-sm text-slate-500 italic">L'événement est terminé.</div>
    )
  }
  return (
    <div className="flex gap-3">
      {[
        { value: cd.days, label: 'jours' },
        { value: cd.hours, label: 'heures' },
        { value: cd.mins, label: 'minutes' },
      ].map((s) => (
        <div key={s.label} className="bg-slate-900 text-white rounded-md px-3 py-2 min-w-[60px] text-center">
          <div className="text-xl font-bold">{String(s.value).padStart(2, '0')}</div>
          <div className="text-[10px] uppercase tracking-wider opacity-75">{s.label}</div>
        </div>
      ))}
    </div>
  )
}

function CapacityBar({ event }) {
  const pct = event.capacity > 0 ? Math.min(100, ((event.registered_count ?? 0) / event.capacity) * 100) : 0
  const tone = event.is_full ? 'bg-red-500' : pct >= 75 ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
        <span className="flex items-center gap-1"><Users size={12} /> Inscrits</span>
        <span className="font-semibold text-slate-800">{event.registered_count ?? 0} / {event.capacity}</span>
      </div>
      <div className="h-2 rounded bg-slate-200 overflow-hidden">
        <div className={`h-2 ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export default function EventDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isStaff = roles.includes('admin') || roles.includes('agent')
  const isStudent = roles.includes('student')
  const queryClient = useQueryClient()

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['events', 'detail', id],
    queryFn: () => getEvent(id),
    retry: false,
  })

  const registerMutation = useMutation({
    mutationFn: () => registerToEvent(event.id),
    onSuccess: () => {
      notifySuccess('Inscription confirmée.')
      queryClient.invalidateQueries({ queryKey: ['events', 'detail', id] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'event-registrations'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'dashboard'] })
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
      queryClient.invalidateQueries({ queryKey: ['events', 'detail', id] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'event-registrations'] })
    },
    onError: (err) => notifyError(err),
  })

  if (isLoading) return <div className="p-6 lg:p-8"><LoadingBlock /></div>

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <Link to="/events" className="text-sm text-brand-700 hover:underline inline-flex items-center gap-1 mb-4">
          <ArrowLeft size={14} /> Retour aux événements
        </Link>
        <EmptyState
          icon={AlertCircle}
          title="Événement introuvable."
          description="Cet événement n'existe pas ou n'est pas (encore) publié."
        />
      </div>
    )
  }
  if (error) return <div className="p-6 lg:p-8"><ErrorBlock /></div>

  const isCancelled = event.is_cancelled
  const isPast = event.starts_at && new Date(event.starts_at) < new Date()
  const myStatus = event.my_registration_status
  const isPending = registerMutation.isPending || unregisterMutation.isPending

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-4xl">
      <Link to="/events" className="text-sm text-brand-700 hover:underline inline-flex items-center gap-1">
        <ArrowLeft size={14} /> Retour aux événements
      </Link>

      <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.18)]">
        <Cover
          seed={`event-${event.id}`}
          icon={CalendarDays}
          height="h-56 md:h-72"
          width={1280}
          rounded=""
          alt=""
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent" aria-hidden />
        <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 text-white">
          <div className="flex flex-wrap gap-2 mb-3">
            {isCancelled && <Badge tone="red">Annulé</Badge>}
            {!isCancelled && event.is_draft && <Badge tone="amber">Brouillon</Badge>}
            {!isCancelled && event.is_full && <Badge tone="red">Complet</Badge>}
            {myStatus === 'active' && !isCancelled && <Badge tone="emerald">Inscrit</Badge>}
          </div>
          <h2 className="text-3xl md:text-4xl font-display font-bold tracking-tight">{event.title}</h2>
          <div className="mt-2 text-sm text-white/85 inline-flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} /> {formatDateTime(event.starts_at)}
            </span>
            {event.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={14} /> {event.location}
              </span>
            )}
          </div>
        </div>
      </div>

      <Card>
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <CalendarDays size={16} className="text-brand-600" />
                <span className="font-medium">{formatDateTime(event.starts_at)}</span>
              </div>
              {event.ends_at && (
                <div className="text-xs text-slate-500 ml-6">
                  jusqu'au {formatDateTime(event.ends_at)}
                </div>
              )}
              {event.location && (
                <div className="flex items-center gap-2 text-slate-700">
                  <MapPin size={16} className="text-brand-600" />
                  <span>{event.location}</span>
                </div>
              )}
              {event.creator?.name && (
                <div className="text-xs text-slate-500">
                  Organisé par <span className="font-medium text-slate-700">{event.creator.name}</span>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <CapacityBar event={event} />
              {!isCancelled && !isPast && (
                <div>
                  <div className="text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1 mb-1.5">
                    <Clock size={12} /> Démarre dans
                  </div>
                  <CountdownBlock targetIso={event.starts_at} />
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-2">Description</h3>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{event.description}</p>
          </div>
        </CardBody>
      </Card>

      {isStudent && !isCancelled && !isPast && !event.is_draft && (
        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold text-slate-700">Mon inscription</h3>
          </CardHeader>
          <CardBody>
            {myStatus === 'active' ? (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-slate-700">
                  Vous êtes inscrit(e) à cet événement.
                </p>
                <Button
                  variant="secondary"
                  icon={XIcon}
                  onClick={() => unregisterMutation.mutate()}
                  loading={isPending}
                >
                  Se désinscrire
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-slate-700">
                  {event.is_full
                    ? "Cet événement est complet — surveillez les désistements."
                    : "Cet événement vous intéresse ? Inscrivez-vous en un clic."}
                </p>
                <Button
                  variant="success"
                  icon={Check}
                  onClick={() => registerMutation.mutate()}
                  loading={isPending}
                  disabled={event.is_full}
                >
                  {event.is_full ? 'Complet' : "S'inscrire"}
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {isStaff && (
        <Card>
          <CardHeader>
            <h3 className="text-sm font-semibold text-slate-700">Gestion staff</h3>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-slate-600">
              Modifier, annuler ou supprimer cet événement depuis la page{' '}
              <Link to="/events" className="text-brand-700 hover:underline">Événements</Link>.
            </p>
          </CardBody>
        </Card>
      )}
    </div>
  )
}
