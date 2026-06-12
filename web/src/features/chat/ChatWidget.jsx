import { useEffect, useRef, useState } from 'react'
import { MessageCircle, X, Send, Loader2 } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { sendChatMessage } from './api'

const WELCOME = {
  role: 'assistant',
  content:
    "Bonjour ! Je suis l'assistant CampusFlow. Posez-moi une question sur la plateforme — vos absences, votre emploi du temps, comment soumettre une justification…",
}

export default function ChatWidget() {
  const { user } = useAuth()
  const isStudent = user?.roles?.includes('student') ?? false

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([WELCOME])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const listRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const el = listRef.current
    if (el && typeof el.scrollTo === 'function') {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [messages, open])

  if (!isStudent) return null

  async function handleSend(e) {
    e.preventDefault()
    const trimmed = input.trim()
    if (!trimmed || sending) return

    const next = [...messages, { role: 'user', content: trimmed }]
    setMessages(next)
    setInput('')
    setSending(true)
    setError(null)

    try {
      const conversation = next.filter((m) => m !== WELCOME).slice(-20)
      const { message } = await sendChatMessage({ messages: conversation })
      setMessages((prev) => [...prev, { role: 'assistant', content: message }])
    } catch (err) {
      const fallback = err?.response?.data?.message ?? "Une erreur est survenue. Réessayez."
      setError(fallback)
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-30 grid place-items-center w-13 h-13 rounded-full bg-brand-600 text-white shadow-lg shadow-brand-700/30 hover:bg-brand-700 hover:shadow-xl transition-all"
          style={{ width: 52, height: 52 }}
          aria-label="Ouvrir l'assistant"
        >
          <MessageCircle size={22} strokeWidth={2} />
        </button>
      )}

      {open && (
        <div
          className="fixed bottom-5 right-5 z-30 flex flex-col w-[min(22rem,calc(100vw-2.5rem))] h-[min(32rem,calc(100vh-2.5rem))] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
          role="dialog"
          aria-label="Assistant CampusFlow"
        >
          <header className="flex items-center justify-between px-4 py-3 bg-brand-600 text-white">
            <div className="flex items-center gap-2">
              <span className="grid place-items-center w-7 h-7 rounded-full bg-white/15">
                <MessageCircle size={15} />
              </span>
              <div className="leading-tight">
                <div className="font-semibold text-sm">Assistant CampusFlow</div>
                <div className="text-[10px] text-white/70 uppercase tracking-wider">En ligne</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-white/15"
              aria-label="Fermer l'assistant"
            >
              <X size={16} />
            </button>
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-brand-50/40">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={[
                    'max-w-[85%] px-3 py-2 text-sm rounded-2xl whitespace-pre-wrap break-words',
                    m.role === 'user'
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm',
                  ].join(' ')}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-start">
                <div className="px-3 py-2 text-sm rounded-2xl bg-white border border-slate-200 text-slate-500 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" />
                  L'assistant rédige…
                </div>
              </div>
            )}
            {error && (
              <div role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {error}
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="border-t border-slate-200 p-2 bg-white flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend(e)
                }
              }}
              placeholder="Posez votre question…"
              rows={1}
              maxLength={2000}
              disabled={sending}
              className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="grid place-items-center w-9 h-9 rounded-lg bg-brand-600 text-white hover:bg-brand-700 disabled:bg-brand-300 disabled:cursor-not-allowed transition-colors"
              aria-label="Envoyer"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  )
}
