import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Loader2, CheckCircle2, XCircle, Mail } from 'lucide-react'
import api from '../../lib/axios'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const [state, setState] = useState({ status: 'verifying', message: '' })

  useEffect(() => {
    const id = params.get('id')
    const hash = params.get('hash')
    const expires = params.get('expires')
    const signature = params.get('signature')

    if (!id || !hash || !expires || !signature) {
      setState({ status: 'error', message: 'Lien incomplet.' })
      return
    }

    api.post(`/api/email/verify/${id}/${hash}`, {}, {
      params: { expires, signature },
    })
      .then((res) => setState({ status: 'success', message: res.data?.message ?? 'Email vérifié.' }))
      .catch((err) => setState({
        status: 'error',
        message: err?.response?.data?.message ?? 'Lien invalide ou expiré.',
      }))
  }, [params])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-brand-50 p-6">
      <div className="w-full max-w-sm space-y-5 bg-white border border-slate-200 rounded-2xl p-8 shadow-lg text-center">
        <div className="flex justify-center">
          {state.status === 'verifying' && <Loader2 size={36} className="animate-spin text-brand-600" />}
          {state.status === 'success' && <CheckCircle2 size={36} className="text-emerald-600" />}
          {state.status === 'error' && <XCircle size={36} className="text-red-600" />}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center justify-center gap-2">
            <Mail size={20} /> Vérification email
          </h1>
          <p className="text-sm text-slate-600 mt-2">{state.message || 'Vérification en cours…'}</p>
        </div>
        <Link
          to="/login"
          className="inline-block w-full bg-slate-900 text-white py-2.5 rounded-md text-sm font-semibold hover:bg-slate-800"
        >
          Retour à la connexion
        </Link>
      </div>
    </div>
  )
}
