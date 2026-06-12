import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { User as UserIcon, Lock, ChevronDown, ChevronUp, Camera, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { updateMyProfile, uploadMyAvatar, deleteMyAvatar } from './api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Button from '../../ui/Button'
import { Field, Input } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { notifySuccess, notifyError } from '../../ui/toast'

export default function MyProfilePage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [profileForm, setProfileForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
  })
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    password: '',
    password_confirmation: '',
  })
  const [errors, setErrors] = useState({})

  const profileMutation = useMutation({
    mutationFn: () => updateMyProfile({
      name: profileForm.name,
      email: profileForm.email,
    }),
    onSuccess: () => {
      notifySuccess('Profil mis à jour.')
      // Invalidate the auth user cache so the Topbar pill refreshes.
      queryClient.invalidateQueries({ queryKey: ['me'] })
      setErrors({})
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
      if (!Object.keys(apiErrors).length) notifyError(err)
    },
  })

  const passwordMutation = useMutation({
    mutationFn: () => updateMyProfile({
      current_password: passwordForm.current_password,
      password: passwordForm.password,
      password_confirmation: passwordForm.password_confirmation,
    }),
    onSuccess: () => {
      notifySuccess('Mot de passe mis à jour.')
      setPasswordForm({ current_password: '', password: '', password_confirmation: '' })
      setPasswordOpen(false)
      setErrors({})
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
      if (!Object.keys(apiErrors).length) notifyError(err)
    },
  })

  if (!user) {
    return <div className="p-6"><LoadingBlock /></div>
  }

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-2xl">
      <PageHeader title="Mon profil" description="Gérer vos informations personnelles et votre mot de passe." />

      <AvatarCard />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-md bg-brand-50 text-brand-600">
              <UserIcon size={16} />
            </span>
            <h3 className="text-base font-semibold text-slate-800">Informations</h3>
          </div>
        </CardHeader>
        <CardBody>
          <form
            onSubmit={(e) => { e.preventDefault(); setErrors({}); profileMutation.mutate() }}
            aria-label="Informations personnelles"
            className="space-y-4"
          >
            <Field label="Nom complet" required error={errors.name}>
              <Input
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                maxLength={120}
              />
            </Field>
            <Field label="Email" required error={errors.email}>
              <Input
                required
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                maxLength={120}
              />
            </Field>
            <div className="flex justify-end pt-2 border-t border-slate-200">
              <Button variant="primary" type="submit" loading={profileMutation.isPending}>
                Enregistrer
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <button
            type="button"
            onClick={() => setPasswordOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-2 text-left"
            aria-expanded={passwordOpen}
            aria-controls="password-section"
          >
            <span className="flex items-center gap-2">
              <span className="p-1.5 rounded-md bg-amber-50 text-amber-600">
                <Lock size={16} />
              </span>
              <span className="text-base font-semibold text-slate-800">Changer le mot de passe</span>
            </span>
            {passwordOpen ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
          </button>
        </CardHeader>
        {passwordOpen && (
          <CardBody>
            <form
              id="password-section"
              onSubmit={(e) => { e.preventDefault(); setErrors({}); passwordMutation.mutate() }}
              aria-label="Changer le mot de passe"
              className="space-y-4"
            >
              <Field
                label="Mot de passe actuel"
                required
                error={errors.current_password}
                hint="Requis pour valider toute modification du mot de passe."
              >
                <Input
                  required
                  type="password"
                  value={passwordForm.current_password}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, current_password: e.target.value }))}
                />
              </Field>
              <Field label="Nouveau mot de passe" required hint="Minimum 8 caractères." error={errors.password}>
                <Input
                  required
                  type="password"
                  value={passwordForm.password}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, password: e.target.value }))}
                />
              </Field>
              <Field label="Confirmer le nouveau mot de passe" required>
                <Input
                  required
                  type="password"
                  value={passwordForm.password_confirmation}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, password_confirmation: e.target.value }))}
                />
              </Field>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <Button
                  variant="secondary"
                  type="button"
                  onClick={() => { setPasswordOpen(false); setPasswordForm({ current_password: '', password: '', password_confirmation: '' }) }}
                  disabled={passwordMutation.isPending}
                >
                  Annuler
                </Button>
                <Button variant="primary" type="submit" loading={passwordMutation.isPending}>
                  Changer le mot de passe
                </Button>
              </div>
            </form>
          </CardBody>
        )}
      </Card>
    </div>
  )
}

function AvatarCard() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const fileRef = useRef(null)
  const [previewUrl, setPreviewUrl] = useState(null)

  const uploadMutation = useMutation({
    mutationFn: (file) => uploadMyAvatar(file),
    onSuccess: () => {
      notifySuccess('Photo de profil mise à jour.')
      setPreviewUrl(null)
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (err) => {
      notifyError(err)
      setPreviewUrl(null)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: deleteMyAvatar,
    onSuccess: () => {
      notifySuccess('Photo retirée.')
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (err) => notifyError(err),
  })

  const initial = (user?.name ?? '?').charAt(0).toUpperCase()
  const display = previewUrl
    ?? (user?.avatar_url ? `${user.avatar_url}?v=${user.id}` : null)

  function pick(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPreviewUrl(URL.createObjectURL(file))
    uploadMutation.mutate(file)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-md bg-brand-50 text-brand-600">
            <Camera size={16} />
          </span>
          <h3 className="text-base font-semibold text-slate-800">Photo de profil</h3>
        </div>
      </CardHeader>
      <CardBody>
        <div className="flex items-center gap-5">
          <div className="relative">
            {display ? (
              <img
                src={display}
                alt="Avatar"
                className="w-24 h-24 rounded-full object-cover border-2 border-slate-200"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-brand-500 via-brand-500 to-brand-500 grid place-items-center text-white text-4xl font-bold border-2 border-slate-200">
                {initial}
              </div>
            )}
            {uploadMutation.isPending && (
              <div className="absolute inset-0 bg-white/70 rounded-full grid place-items-center text-xs text-slate-600">
                …
              </div>
            )}
          </div>
          <div className="flex-1 space-y-2">
            <p className="text-sm text-slate-600">
              Format JPG, PNG ou WebP. 2 Mo maximum.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp"
              onChange={pick}
              className="hidden"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={Camera}
                onClick={() => fileRef.current?.click()}
                disabled={uploadMutation.isPending}
              >
                {user?.avatar_url ? 'Changer la photo' : 'Ajouter une photo'}
              </Button>
              {user?.avatar_url && (
                <Button
                  variant="ghost"
                  icon={Trash2}
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => deleteMutation.mutate()}
                  loading={deleteMutation.isPending}
                >
                  Retirer
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}
