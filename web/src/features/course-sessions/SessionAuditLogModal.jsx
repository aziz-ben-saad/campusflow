import { useQuery } from '@tanstack/react-query'
import { History, PlusCircle, Pencil, Trash2 } from 'lucide-react'
import { listCourseSessionAuditLogs } from './api'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const EVENT_LABELS = {
  created: 'Création',
  updated: 'Modification',
  deleted: 'Suppression',
}
const EVENT_TONES = {
  created: 'emerald',
  updated: 'sky',
  deleted: 'red',
}
const EVENT_ICONS = {
  created: PlusCircle,
  updated: Pencil,
  deleted: Trash2,
}

function formatDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/** Admin-only modal showing the audit timeline of a course session. */
export default function SessionAuditLogModal({ session, onClose }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['course-session-audit-logs', session.id],
    queryFn: () => listCourseSessionAuditLogs(session.id),
    retry: false,
  })

  return (
    <Modal open={true} onClose={onClose} title={`Historique — séance ${session.id}`} size="xl">
      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}
      {!isLoading && !error && (
        <>
          {(!data || data.length === 0) ? (
            <EmptyState
              icon={History}
              title="Aucun événement."
              description="Cette séance n'a pas encore été modifiée."
            />
          ) : (
            <ol className="border border-slate-200 rounded-md divide-y divide-slate-100 max-h-[28rem] overflow-y-auto">
              {data.map((log) => {
                const Icon = EVENT_ICONS[log.event] ?? History
                const tone = EVENT_TONES[log.event] ?? 'slate'
                const label = EVENT_LABELS[log.event] ?? log.event
                return (
                  <li key={log.id} className="px-4 py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone={tone}><Icon size={11} className="inline mr-1" />{label}</Badge>
                      <span className="text-xs text-slate-500">{formatDateTime(log.created_at)}</span>
                      {log.user?.name && (
                        <span className="text-xs text-slate-700">· par <strong>{log.user.name}</strong></span>
                      )}
                      {log.ip_address && <span className="text-xs text-slate-400">· {log.ip_address}</span>}
                    </div>
                    {log.event === 'updated' && log.new_values && (
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                        {Object.entries(log.new_values).map(([key, newVal]) => (
                          <div key={key} className="bg-slate-50 border border-slate-200 rounded px-2 py-1">
                            <div className="font-medium text-slate-700">{key}</div>
                            <div className="text-slate-500">
                              <span className="line-through text-rose-600">{stringify(log.old_values?.[key])}</span>
                              {' → '}
                              <span className="text-emerald-700 font-medium">{stringify(newVal)}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
          <div className="flex justify-end pt-3">
            <Button variant="secondary" onClick={onClose}>Fermer</Button>
          </div>
        </>
      )}
    </Modal>
  )
}

function stringify(v) {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}
