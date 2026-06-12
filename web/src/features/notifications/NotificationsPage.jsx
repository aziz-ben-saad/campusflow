import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Bell, BellOff, CheckCheck, Trash2, CalendarX, Newspaper, CalendarDays, AlertCircle, ClipboardList, XCircle, CheckCircle2, UserMinus, Trophy, FileText, Printer } from 'lucide-react'
import {
  listMyNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification,
} from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody } from '../../ui/Card'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import Pagination from '../../ui/Pagination'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

function formatRelative(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function formatEventDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function NotificationItem({ notification, onMarkRead, onDelete }) {
  const { type, payload, is_read, created_at, id } = notification

  const renderBody = () => {
    if (payload?.type === 'event_cancelled') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-red-50 text-red-600">
              <CalendarX size={16} />
            </span>
            <span className="font-medium text-slate-800">Événement annulé</span>
          </div>
          <div className="text-sm text-slate-700">
            <strong>« {payload.event_title} »</strong>
            {payload.event_starts_at && (
              <span className="text-slate-500"> — prévu le {formatEventDate(payload.event_starts_at)}</span>
            )}
          </div>
          {payload.reason && (
            <div className="text-sm text-slate-600 italic">Raison : {payload.reason}</div>
          )}
        </div>
      )
    }
    if (payload?.type === 'news_published') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-brand-50 text-brand-600">
              <Newspaper size={16} />
            </span>
            <span className="font-medium text-slate-800">Nouvelle actualité</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to="/news" className="font-medium text-brand-700 hover:underline">
              « {payload.news_title} »
            </Link>
            {payload.published_at && (
              <span className="text-slate-500"> — publiée le {formatEventDate(payload.published_at)}</span>
            )}
          </div>
        </div>
      )
    }
    if (payload?.type === 'event_published') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-emerald-50 text-emerald-600">
              <CalendarDays size={16} />
            </span>
            <span className="font-medium text-slate-800">Nouvel événement</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/events/${payload.event_id}`} className="font-medium text-emerald-700 hover:underline">
              « {payload.event_title} »
            </Link>
            {payload.event_starts_at && (
              <span className="text-slate-500"> — prévu le {formatEventDate(payload.event_starts_at)}</span>
            )}
          </div>
        </div>
      )
    }
    if (payload?.type === 'assignment_published') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-amber-50 text-amber-700">
              <ClipboardList size={16} />
            </span>
            <span className="font-medium text-slate-800">Nouveau devoir publié</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/assignments/${payload.assignment_id}`} className="font-medium text-amber-700 hover:underline">
              « {payload.assignment_title} »
            </Link>
            {payload.subject_name && <span className="text-slate-500"> — {payload.subject_name}</span>}
            {payload.class_group_name && <span className="text-slate-500"> · {payload.class_group_name}</span>}
          </div>
          <div className="text-xs text-slate-500">
            {payload.assignment_type && <>Type : {payload.assignment_type}</>}
            {payload.due_date && <> · à rendre le {payload.due_date}</>}
            {payload.max_score != null && <> · /{payload.max_score}</>}
          </div>
        </div>
      )
    }
    if (payload?.type === 'absence_marked') {
      const isLate = payload.status === 'late'
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`p-1.5 rounded-md ${isLate ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
              <UserMinus size={16} />
            </span>
            <span className="font-medium text-slate-800">
              {isLate ? 'Retard signalé' : 'Absence signalée'}
            </span>
          </div>
          <div className="text-sm text-slate-700">
            <strong>{payload.subject_name ?? 'Séance'}</strong>
            {payload.class_group_name && <span className="text-slate-500"> — {payload.class_group_name}</span>}
          </div>
          <div className="text-xs text-slate-500">
            {payload.session_date && <>Le {payload.session_date}</>}
            {payload.start_time && <> · {payload.start_time}{payload.end_time ? `–${payload.end_time}` : ''}</>}
            {' · '}<Link to="/me/absences" className="text-brand-700 hover:underline">Voir mes absences</Link>
          </div>
        </div>
      )
    }
    if (payload?.type === 'grade_received') {
      const score = payload.score
      const max = payload.max_score
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-brand-50 text-brand-700">
              <Trophy size={16} />
            </span>
            <span className="font-medium text-slate-800">Note reçue</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/assignments/${payload.assignment_id}`} className="font-medium text-brand-700 hover:underline">
              « {payload.assignment_title} »
            </Link>
            {payload.subject_name && <span className="text-slate-500"> — {payload.subject_name}</span>}
          </div>
          <div className="text-xs text-slate-700">
            <strong className="text-slate-900 text-base tabular-nums">
              {score != null ? Number(score).toFixed(2) : '—'}
            </strong>
            {max != null && <span className="text-slate-500"> / {max}</span>}
            {payload.comment && (
              <span className="ml-2 italic text-slate-500">« {payload.comment} »</span>
            )}
          </div>
        </div>
      )
    }
    if (payload?.type === 'session_cancelled') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-rose-50 text-rose-700">
              <XCircle size={16} />
            </span>
            <span className="font-medium text-slate-800">Séance annulée</span>
          </div>
          <div className="text-sm text-slate-700">
            <strong>{payload.subject_name ?? 'Séance'}</strong>
            {payload.class_group_name && <span className="text-slate-500"> — {payload.class_group_name}</span>}
          </div>
          <div className="text-xs text-slate-500">
            {payload.session_date && <>Le {payload.session_date}</>}
            {payload.start_time && <> · {payload.start_time}{payload.end_time ? `–${payload.end_time}` : ''}</>}
          </div>
        </div>
      )
    }
    if (payload?.type === 'exam_scheduled') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-red-50 text-red-700">
              <AlertCircle size={16} />
            </span>
            <span className="font-medium text-slate-800">Examen programmé</span>
          </div>
          <div className="text-sm text-slate-700">
            <strong>{payload.subject_name ?? 'Matière'}</strong>
            {payload.class_group_name && <span className="text-slate-500"> — {payload.class_group_name}</span>}
          </div>
          <div className="text-xs text-slate-500">
            {payload.session_date && <>Le {payload.session_date}</>}
            {payload.start_time && <> · {payload.start_time}{payload.end_time ? `–${payload.end_time}` : ''}</>}
            {payload.room && <> · Salle {payload.room}</>}
          </div>
        </div>
      )
    }
    if (payload?.type === 'assignment_accepted') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={16} />
            </span>
            <span className="font-medium text-slate-800">Devoir accepté par la scolarité</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/assignments/${payload.assignment_id}`} className="font-medium text-emerald-700 hover:underline">
              « {payload.assignment_title} »
            </Link>
            {payload.subject_name && <span className="text-slate-500"> — {payload.subject_name}</span>}
            {payload.class_group_name && <span className="text-slate-500"> · {payload.class_group_name}</span>}
          </div>
          <div className="text-xs text-slate-500">
            Vos notes ont été publiées aux étudiants.
          </div>
        </div>
      )
    }
    if (payload?.type === 'assignment_rejected') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-rose-50 text-rose-700">
              <XCircle size={16} />
            </span>
            <span className="font-medium text-slate-800">Devoir refusé par la scolarité</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/assignments/${payload.assignment_id}`} className="font-medium text-rose-700 hover:underline">
              « {payload.assignment_title} »
            </Link>
            {payload.subject_name && <span className="text-slate-500"> — {payload.subject_name}</span>}
            {payload.class_group_name && <span className="text-slate-500"> · {payload.class_group_name}</span>}
          </div>
          {payload.note && (
            <div className="text-xs text-slate-700 italic bg-rose-50 border border-rose-100 rounded px-2 py-1">
              Motif : {payload.note}
            </div>
          )}
        </div>
      )
    }
    if (payload?.type === 'exam_paper_uploaded') {
      return (
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-brand-50 text-brand-700">
              <Printer size={16} />
            </span>
            <span className="font-medium text-slate-800">Sujet à imprimer</span>
          </div>
          <div className="text-sm text-slate-700">
            <Link to={`/assignments/${payload.assignment_id}`} className="font-medium text-brand-700 hover:underline">
              « {payload.assignment_title} »
            </Link>
            {payload.teacher_name && <span className="text-slate-500"> — {payload.teacher_name}</span>}
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <FileText size={12} /> {payload.original_filename ?? 'sujet.pdf'}
            {payload.class_group_name && <span> · {payload.class_group_name}</span>}
          </div>
        </div>
      )
    }
    // Fallback for unknown types — show raw payload.
    return (
      <div>
        <div className="font-medium text-slate-800 break-all">{type}</div>
        <pre className="text-xs text-slate-500 mt-1 whitespace-pre-wrap">{JSON.stringify(payload, null, 2)}</pre>
      </div>
    )
  }

  return (
    <Card className={!is_read ? 'border-l-4 border-l-brand-500' : 'opacity-75'}>
      <CardBody>
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {renderBody()}
            <div className="text-xs text-slate-400 mt-2 flex items-center gap-2">
              {!is_read && <Badge tone="sky">Nouveau</Badge>}
              <span>{formatRelative(created_at)}</span>
            </div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            {!is_read && (
              <button
                onClick={() => onMarkRead(id)}
                className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50"
                aria-label="Marquer comme lu"
                title="Marquer comme lu"
              >
                <CheckCheck size={16} />
              </button>
            )}
            <button
              onClick={() => onDelete(id)}
              className="p-1.5 rounded text-red-600 hover:bg-red-50"
              aria-label="Supprimer"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

export default function NotificationsPage() {
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const queryClient = useQueryClient()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['me', 'notifications'] })
  }

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'notifications', { page, unreadOnly }],
    queryFn: () => listMyNotifications({ page, perPage: 15, unreadOnly }),
    placeholderData: keepPreviousData,
  })

  const markReadMutation = useMutation({
    mutationFn: (id) => markNotificationAsRead(id),
    onSuccess: () => invalidate(),
    onError: (err) => notifyError(err),
  })

  const markAllMutation = useMutation({
    mutationFn: () => markAllNotificationsAsRead(),
    onSuccess: (count) => {
      notifySuccess(`${count} notification${count > 1 ? 's' : ''} marquée${count > 1 ? 's' : ''} comme lue${count > 1 ? 's' : ''}.`)
      invalidate()
    },
    onError: (err) => notifyError(err),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteNotification(id),
    onSuccess: () => invalidate(),
    onError: (err) => notifyError(err),
  })

  const items = data?.data ?? []
  const hasUnread = items.some((n) => !n.is_read)

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-3xl">
      <PageHeader
        title="Notifications"
        description="Annonces importantes vous concernant."
        actions={
          <div className="flex gap-2">
            <Button
              variant={unreadOnly ? 'primary' : 'secondary'}
              icon={unreadOnly ? Bell : BellOff}
              onClick={() => { setUnreadOnly(!unreadOnly); setPage(1) }}
            >
              {unreadOnly ? 'Voir tout' : 'Non lues'}
            </Button>
            {hasUnread && (
              <Button
                variant="success"
                icon={CheckCheck}
                onClick={() => markAllMutation.mutate()}
                loading={markAllMutation.isPending}
              >
                Tout marquer comme lu
              </Button>
            )}
          </div>
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'Aucune notification non lue.' : 'Aucune notification.'}
          description="Vous serez notifié(e) ici lors d'événements importants (ex : annulation d'événement)."
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-3">
          {items.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              onMarkRead={(id) => markReadMutation.mutate(id)}
              onDelete={(id) => deleteMutation.mutate(id)}
            />
          ))}
          <Pagination meta={data?.meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  )
}
