import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Send, Trash2, MessageCircle } from 'lucide-react'
import {
  listCourseMaterialComments,
  postCourseMaterialComment,
  deleteCourseMaterialComment,
} from './api'
import { useAuth } from '../auth/AuthProvider'
import Button from '../../ui/Button'
import { LoadingBlock } from '../../ui/Loading'
import { notifyError } from '../../ui/toast'

function formatDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  })
}

export default function ForumSection({ materialId, materialTeacherId }) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [body, setBody] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['course-material-comments', materialId],
    queryFn: () => listCourseMaterialComments(materialId),
  })

  const postMutation = useMutation({
    mutationFn: () => postCourseMaterialComment(materialId, body.trim()),
    onSuccess: () => {
      setBody('')
      queryClient.invalidateQueries({ queryKey: ['course-material-comments', materialId] })
    },
    onError: (err) => notifyError(err),
  })

  const deleteMutation = useMutation({
    mutationFn: (commentId) => deleteCourseMaterialComment(materialId, commentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-material-comments', materialId] })
    },
    onError: (err) => notifyError(err),
  })

  const comments = data?.data ?? []
  const canDelete = (c) => {
    if (!user) return false
    if (c.user_id === user.id) return true
    const roles = user.roles ?? []
    if (roles.includes('admin') || roles.includes('agent')) return true
    if (roles.includes('teacher') && user.id === materialTeacherId) return true
    return false
  }

  return (
    <div className="space-y-4">
      <div className="bg-brand-50 border border-brand-100 rounded-md p-3 text-xs text-slate-700 leading-relaxed">
        <strong className="text-slate-800">Charte du forum :</strong> respectez vos camarades et vos enseignants.
        Restez constructifs et concis. Les messages inappropriés peuvent être supprimés par la modération.
      </div>

      {isLoading && <LoadingBlock />}

      {!isLoading && (
        <>
          {comments.length === 0 ? (
            <p className="text-sm italic text-slate-500 flex items-center gap-2 justify-center py-4">
              <MessageCircle size={16} /> Aucun message pour le moment. Soyez le premier !
            </p>
          ) : (
            <ul className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {comments.map((c) => (
                <li key={c.id} className="border border-slate-200 rounded-md p-3 bg-white">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-slate-700">{c.user?.name ?? '—'}</span>
                        <span>·</span>
                        <span>{formatDateTime(c.created_at)}</span>
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-line break-words">{c.body}</p>
                    </div>
                    {canDelete(c) && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(c.id)}
                        disabled={deleteMutation.isPending && deleteMutation.variables === c.id}
                        className="p-1 rounded text-red-500 hover:bg-red-50 shrink-0 disabled:opacity-50"
                        aria-label="Supprimer le message"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (body.trim().length === 0) return
              postMutation.mutate()
            }}
            className="space-y-2"
          >
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Écrire un message…"
              rows={3}
              maxLength={2000}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 resize-none"
              disabled={postMutation.isPending}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">
                {body.length} / 2000
              </span>
              <Button
                type="submit"
                variant="success"
                icon={Send}
                loading={postMutation.isPending}
                disabled={body.trim().length === 0}
              >
                Envoyer
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
