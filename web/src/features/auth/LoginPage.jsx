import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, LogIn, Mail, Lock } from 'lucide-react'
import { useAuth } from './AuthProvider'
import campusBg from '../../assets/image-univ.jpg'

export default function LoginPage() {
  const { login, isLoggingIn, loginError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const onSubmit = (e) => {
    e.preventDefault()
    login({ email, password })
  }

  return (
    <div className="min-h-screen flex bg-mesh font-sans">
      <div className="hidden md:flex md:flex-col md:w-1/2 bg-mesh-animated text-white p-12 justify-between relative overflow-hidden">
        <img
          src={campusBg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity"
          aria-hidden
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/60 via-brand-950/40 to-brand-950/40" aria-hidden />
        <div className="absolute inset-0 bg-grid opacity-[0.06]" aria-hidden />
        <div className="absolute top-1/3 -left-20 w-96 h-96 rounded-full bg-brand-400/20 blur-3xl animate-float" aria-hidden />
        <div className="absolute bottom-10 right-10 w-80 h-80 rounded-full bg-brand-500/15 blur-3xl" aria-hidden />

        <div className="relative flex items-center gap-3">
          <div className="relative">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-500 grid place-items-center font-bold text-xl shadow-lg shadow-brand-500/40">
              C
            </div>
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-brand-400 via-brand-500 to-brand-500 blur-lg opacity-50 -z-10" />
          </div>
          <span className="text-2xl font-display font-bold tracking-tight">CampusFlow</span>
        </div>

        <div className="relative space-y-4 max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/10 backdrop-blur-sm text-xs text-white/80">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            Plateforme universitaire nouvelle génération
          </div>
          <h2 className="text-4xl font-display font-bold leading-tight tracking-tight">
            Tout votre <span className="text-gradient">campus</span>,<br />en un seul flux.
          </h2>
          <p className="text-slate-200/90 leading-relaxed">
            Inscriptions, suivi des absences et activités socio-culturelles —
            une seule application pour la scolarité, les étudiants et les enseignants.
          </p>
          <ul className="pt-2 space-y-2 text-sm text-slate-200/80">
            <li className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-brand-300" /> Pointage des présences en temps réel
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-brand-300" /> Justifications avec pièces justificatives
            </li>
            <li className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-brand-300" /> Tableau de bord personnel pour chaque rôle
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-slate-400/80">PFE · Tac-Tic · Parc Technologique El Ghazala</p>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 relative">
        <div className="absolute inset-0 bg-grid opacity-[0.04] md:hidden" aria-hidden />
        <form
          onSubmit={onSubmit}
          className="relative w-full max-w-sm space-y-5 bg-white/90 backdrop-blur-sm border border-slate-200/80 rounded-2xl p-8 shadow-[0_20px_60px_-20px_rgba(15,23,42,0.18)]"
          aria-labelledby="login-heading"
        >
          <div>
            <h1 id="login-heading" className="text-2xl font-display font-bold text-slate-900 tracking-tight">
              Connexion
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Accédez à votre espace CampusFlow.
            </p>
          </div>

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
                className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm bg-white/70 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 transition-all"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1.5">
              Mot de passe
            </label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm bg-white/70 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 transition-all"
              />
            </div>
          </div>

          {loginError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
              Identifiants invalides.
            </p>
          )}

          <button
            type="submit"
            disabled={isLoggingIn}
            className="group relative w-full inline-flex items-center justify-center gap-2 bg-gradient-to-br from-slate-900 to-slate-800 hover:from-brand-600 hover:via-brand-600 hover:to-brand-700 text-white py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50 transition-all shadow-md hover:shadow-lg hover:shadow-brand-500/25"
          >
            {isLoggingIn ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} className="group-hover:translate-x-0.5 transition-transform" />}
            {isLoggingIn ? 'Connexion…' : 'Se connecter'}
          </button>

          <p className="text-center text-xs text-slate-500">
            <Link to="/forgot-password" className="text-brand-700 hover:text-brand-900 hover:underline">
              Mot de passe oublié ?
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
