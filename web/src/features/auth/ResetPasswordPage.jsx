import { useState } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Loader2, Lock, ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react'
import { resetPassword } from './passwordResetApi'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const email = params.get('email') ?? ''

  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  const mutation = useMutation({
    mutationFn: () => resetPassword({
      token,
      email,
      password,
      password_confirmation: confirmation,
    }),
    onSuccess: () => {
      // Navigate to login after a brief delay so user can read the success message.
      setTimeout(() => navigate('/login'), 1800)
    },
  })

  const onSubmit = (e) => {
    e.preventDefault()
    mutation.mutate()
  }

  const missingTokenOrEmail = !token || !email
  const apiErrors = mutation.error?.response?.data?.errors ?? {}

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-brand-50 p-6">
      <div className="w-full max-w-sm space-y-5 bg-white border border-slate-200 rounded-2xl p-8 shadow-lg">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft size={14} /> Retour à la connexion
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <KeyRound size={22} /> Nouveau mot de passe
          </h1>
          {email && (
            <p className="text-sm text-slate-500 mt-1">
              Pour le compte <strong className="text-slate-700">{email}</strong>
            </p>
          )}
        </div>

        {missingTokenOrEmail && (
          <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            Ce lien est incomplet. Demandez un nouveau lien depuis « mot de passe oublié ».
          </p>
        )}

        {mutation.isSuccess ? (
          <div role="status" className="flex items-start gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-md text-sm">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-emerald-900">Mot de passe réinitialisé.</p>
              <p className="text-emerald-800 mt-1 text-xs">Redirection vers la page de connexion…</p>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Nouveau mot de passe
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 caractères"
                  disabled={missingTokenOrEmail}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 disabled:bg-slate-50"
                />
              </div>
              {apiErrors.password && (
                <p className="text-xs text-red-600 mt-1">{apiErrors.password[0]}</p>
              )}
            </div>

            <div>
              <label htmlFor="confirmation" className="block text-sm font-medium text-slate-700 mb-1.5">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  id="confirmation"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  placeholder="Re-tapez le même mot de passe"
                  disabled={missingTokenOrEmail}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 disabled:bg-slate-50"
                />
              </div>
            </div>

            {mutation.error && Object.keys(apiErrors).length === 0 && (
              <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                {mutation.error?.response?.data?.message ?? 'Le lien est invalide ou expiré.'}
              </p>
            )}

            <button
              type="submit"
              disabled={mutation.isPending || missingTokenOrEmail}
              className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 text-white py-2.5 rounded-md text-sm font-semibold hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {mutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              {mutation.isPending ? 'Réinitialisation…' : 'Réinitialiser'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
