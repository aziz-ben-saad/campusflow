import { useQuery } from '@tanstack/react-query'
import { History, Plus, Pencil, Trash2 } from 'lucide-react'
import Modal from '../../ui/Modal'
import Badge from '../../ui/Badge'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { listStudentAuditLogs } from './api'

const EVENT_LABELS = {
  created: 'Création',
  updated: 'Modification',
  deleted: 'Suppression',
}

const EVENT_TONES = {
  created: 'emerald',
  updated: 'amber',
  deleted: 'red',
}

const EVENT_ICONS = {
  created: Plus,
  updated: Pencil,
  deleted: Trash2,
}

const FIELD_LABELS = {
  user_id: 'Utilisateur lié',
  student_number: 'Numéro étudiant',
  cin: 'CIN',
  birth_date: 'Date de naissance',
  birth_place: 'Lieu de naissance',
  address: 'Adresse',
  gender: 'Genre',
  phone: 'Téléphone',
}

function formatDateTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function ValueCell({ value }) {
  if (value === null || value === undefined || value === '') {
    return <span className="italic text-slate-400">—</span>
  }
  return <span>{String(value)}</span>
}

function DiffTable({ oldValues, newValues }) {
  const keys = Array.from(new Set([
    ...Object.keys(oldValues ?? {}),
    ...Object.keys(newValues ?? {}),
  ]))
  if (keys.length === 0) {
    return <p className="text-xs italic text-slate-400">Aucun détail.</p>
  }
  return (
    <table className="w-full text-xs border-collapse">
      <thead>
        <tr className="text-slate-500">
          <th className="text-left font-medium py-1 pr-3">Champ</th>
          <th className="text-left font-medium py-1 pr-3">Avant</th>
          <th className="text-left font-medium py-1">Après</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((k) => (
          <tr key={k} className="border-t border-slate-100">
            <td className="py-1 pr-3 font-medium text-slate-700">{FIELD_LABELS[k] ?? k}</td>
            <td className="py-1 pr-3 text-slate-600"><ValueCell value={oldValues?.[k]} /></td>
            <td className="py-1 text-slate-800"><ValueCell value={newValues?.[k]} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function StudentHistoryModal({ student, onClose }) {
  const open = Boolean(student)
  const { data, isLoading, error } = useQuery({
    queryKey: ['student-audit-logs', student?.id],
    queryFn: () => listStudentAuditLogs(student.id, { perPage: 50 }),
    enabled: open,
  })

  const logs = data?.data ?? []

  return (
    <Modal open={open} onClose={onClose} title={`Historique — ${student?.user?.name ?? student?.student_number ?? ''}`} size="xl">
      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && logs.length === 0 && (
        <p className="text-sm italic text-slate-500 flex items-center gap-2">
          <History size={16} /> Aucune action enregistrée pour cet étudiant.
        </p>
      )}

      {!isLoading && !error && logs.length > 0 && (
        <ol className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {logs.map((log) => {
            const Icon = EVENT_ICONS[log.event] ?? History
            return (
              <li key={log.id} className="border border-slate-200 rounded-md p-3">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge tone={EVENT_TONES[log.event] ?? 'slate'}>
                    <Icon size={12} className="inline mr-1" />
                    {EVENT_LABELS[log.event] ?? log.event}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    par <span className="font-medium text-slate-700">{log.user?.name ?? 'Système'}</span>
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className="text-xs text-slate-500">{formatDateTime(log.created_at)}</span>
                  {log.ip_address && (
                    <>
                      <span className="text-xs text-slate-400">·</span>
                      <code className="text-[10px] bg-slate-50 border border-slate-200 px-1 rounded text-slate-500">
                        {log.ip_address}
                      </code>
                    </>
                  )}
                </div>
                <DiffTable oldValues={log.old_values} newValues={log.new_values} />
              </li>
            )
          })}
        </ol>
      )}
    </Modal>
  )
}
