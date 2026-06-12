import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { requestPasswordReset } from './passwordResetApi'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const mutation = useMutation({
    mutationFn: () => requestPasswordReset(email),
  })

  const onSubmit = (e) => {
    e.preventDefault()
    mutation.mutate()
  }

  const sent = mutation.isSuccess

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-brand-50 p-6">
      <div className="w-full max-w-sm space-y-5 bg-white border border-slate-200 rounded-2xl p-8 shadow-lg">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft size={14} /> Retour à la connexion
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mot de passe oublié</h1>
          <p className="text-sm text-slate-500 mt-1">
            Entrez votre email — nous vous enverrons un lien pour réinitialiser votre mot de passe.
          </p>
        </div>

        {sent ? (
          <div role="status" className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-md text-sm">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-emerald-900">Si cette adresse correspond à un compte, un email vient de partir.</p>
              <p className="text-emerald-800 mt-1 text-xs">
                Pensez à vérifier vos spams. En développement, le mail est écrit dans <code className="bg-white px-1 rounded">storage/logs/laravel.log</code>.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.com"
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500"
                />
              </div>
            </div>

            {mutation.error && (
              <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {mutation.error?.response?.data?.message ?? 'Une erreur est survenue.'}
              </p>
            )}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 text-white py-2.5 rounded-md text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
              {mutation.isPending ? 'Envoi…' : 'Envoyer le lien'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
