import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Calendar, Plus, Pencil, Trash2 } from 'lucide-react'
import {
  listAcademicCalendarEvents,
  createAcademicCalendarEvent,
  updateAcademicCalendarEvent,
  deleteAcademicCalendarEvent,
} from './api'
import { listAcademicYears } from '../academic-years/api'
import { useAuth } from '../auth/AuthProvider'
import PageHeader from '../../ui/PageHeader'
import Button from '../../ui/Button'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { Field, Input, Select, Textarea } from '../../ui/Field'
import { notifySuccess, notifyError } from '../../ui/toast'
import { useConfirm } from '../../ui/ConfirmDialog'

const KIND_LABELS = {
  period: 'Période',
  holiday: 'Vacances',
  exam: 'Examens',
  public_holiday: 'Jour férié',
  other: 'Autre',
}

const KIND_DEFAULT_COLOR = {
  period: '#3b82f6',
  holiday: '#ec4899',
  exam: '#f59e0b',
  public_holiday: '#94a3b8',
  other: '#6366f1',
}

const EMPTY_FORM = {
  academic_year_id: '',
  title: '',
  description: '',
  starts_on: '',
  ends_on: '',
  kind: 'period',
  color: '#3b82f6',
}

function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T00:00:00').toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

export default function AcademicCalendarPage() {
  const { user } = useAuth()
  const canManage = user?.roles?.includes('admin') || user?.roles?.includes('agent')
  const queryClient = useQueryClient()
  const confirm = useConfirm()

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})

  const { data: yearsData } = useQuery({
    queryKey: ['academic-years', 'all'],
    queryFn: () => listAcademicYears({ perPage: 100 }),
  })

  const { data, isLoading, error } = useQuery({
    queryKey: ['academic-calendar-events'],
    queryFn: () => listAcademicCalendarEvents({ perPage: 500 }),
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['academic-calendar-events'] })
    queryClient.invalidateQueries({ queryKey: ['me', 'dashboard'] })
  }

  const createMutation = useMutation({
    mutationFn: createAcademicCalendarEvent,
    onSuccess: () => { notifySuccess('Événement créé.'); invalidate(); closeForm() },
    onError: handleApiError,
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, ...payload }) => updateAcademicCalendarEvent(id, payload),
    onSuccess: () => { notifySuccess('Événement mis à jour.'); invalidate(); closeForm() },
    onError: handleApiError,
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAcademicCalendarEvent,
    onSuccess: () => { notifySuccess('Événement supprimé.'); invalidate() },
    onError: (err) => notifyError(err),
  })

  function handleApiError(err) {
    const apiErrors = err?.response?.data?.errors ?? {}
    if (Object.keys(apiErrors).length === 0) {
      notifyError(err)
      return
    }
    const flat = {}
    Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
    setErrors(flat)
  }

  function openCreate() { setEditing(null); setForm(EMPTY_FORM); setErrors({}); setShowForm(true) }
  function openEdit(ev) {
    setEditing(ev)
    setForm({
      academic_year_id: String(ev.academic_year_id ?? ''),
      title: ev.title ?? '',
      description: ev.description ?? '',
      starts_on: ev.starts_on ?? '',
      ends_on: ev.ends_on ?? '',
      kind: ev.kind ?? 'period',
      color: ev.color ?? '#3b82f6',
    })
    setErrors({})
    setShowForm(true)
  }
  function closeForm() { setShowForm(false); setEditing(null); setForm(EMPTY_FORM); setErrors({}) }

  function changeKind(kind) {
    setForm((f) => ({
      ...f,
      kind,
      // Auto-fill the color if the user is just picking a category.
      color: KIND_DEFAULT_COLOR[kind] ?? f.color,
    }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    setErrors({})
    const payload = {
      academic_year_id: Number(form.academic_year_id),
      title: form.title.trim(),
      description: form.description.trim() || null,
      starts_on: form.starts_on,
      ends_on: form.ends_on || null,
      kind: form.kind,
      color: form.color,
    }
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...payload })
    } else {
      createMutation.mutate(payload)
    }
  }

  async function handleDelete(ev) {
    const ok = await confirm({
      title: 'Supprimer cet événement ?',
      message: `« ${ev.title} » sera retiré du calendrier de tous les étudiants.`,
      confirmLabel: 'Supprimer',
    })
    if (ok) deleteMutation.mutate(ev.id)
  }

  const years = yearsData?.data ?? []
  const events = data?.data ?? []
  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Calendrier académique"
        description="Périodes, vacances, examens et jours fériés visibles par tous les étudiants sur leur dashboard."
        actions={
          canManage && !showForm && (
            <Button variant="accent" icon={Plus} onClick={openCreate}>+ Nouvel événement</Button>
          )
        }
      />

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {canManage && showForm && (
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-slate-800">
              {editing ? 'Modifier l\'événement' : 'Nouvel événement'}
            </h3>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-4" aria-label={editing ? "Modifier l'événement" : "Nouvel événement"}>
              <Field label="Année académique" required error={errors.academic_year_id}>
                <Select
                  required
                  value={form.academic_year_id}
                  onChange={(e) => setForm((f) => ({ ...f, academic_year_id: e.target.value }))}
                >
                  <option value="">— Choisir —</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>{y.name}{y.is_current ? ' (en cours)' : ''}</option>
                  ))}
                </Select>
              </Field>

              <Field label="Titre" required error={errors.title}>
                <Input
                  required
                  maxLength={200}
                  placeholder="Ex : Vacances de Printemps"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </Field>

              <Field label="Description" error={errors.description} hint="Optionnel — affiché sous le titre dans la timeline.">
                <Textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Date de début" required error={errors.starts_on}>
                  <Input
                    required
                    type="date"
                    value={form.starts_on}
                    onChange={(e) => setForm((f) => ({ ...f, starts_on: e.target.value }))}
                  />
                </Field>
                <Field label="Date de fin" hint="Vide = événement d'un seul jour." error={errors.ends_on}>
                  <Input
                    type="date"
                    value={form.ends_on}
                    onChange={(e) => setForm((f) => ({ ...f, ends_on: e.target.value }))}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Type" required error={errors.kind}>
                  <Select
                    required
                    value={form.kind}
                    onChange={(e) => changeKind(e.target.value)}
                  >
                    {Object.entries(KIND_LABELS).map(([k, l]) => (
                      <option key={k} value={k}>{l}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Couleur" required error={errors.color} hint="Couleur du point sur la timeline.">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.color}
                      onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                      className="w-12 h-10 rounded border border-slate-300 cursor-pointer"
                    />
                    <Input
                      required
                      value={form.color}
                      onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
                      pattern="^#[0-9a-fA-F]{6}$"
                      maxLength={7}
                      placeholder="#3b82f6"
                    />
                  </div>
                </Field>
              </div>

              <div className="flex gap-2">
                <Button type="submit" variant="accent" loading={isPending}>
                  {isPending ? 'Enregistrement…' : 'Enregistrer'}
                </Button>
                <Button type="button" variant="secondary" onClick={closeForm}>Annuler</Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {!isLoading && !error && events.length === 0 && (
        <EmptyState
          icon={Calendar}
          title="Aucun événement."
          description={canManage ? 'Créez le premier événement du calendrier.' : null}
        />
      )}

      {!isLoading && !error && events.length > 0 && (
        <Card>
          <ol className="relative divide-y divide-slate-100">
            {events.map((ev) => (
              <li key={ev.id} className="px-5 py-3 flex items-start gap-4 hover:bg-slate-50 transition-colors">
                <div className="w-28 shrink-0 text-xs leading-tight tabular-nums text-slate-700 pt-1">
                  <div className="font-medium">{formatDate(ev.starts_on)}</div>
                  {ev.ends_on && <div className="text-slate-500">{formatDate(ev.ends_on)}</div>}
                </div>
                <span
                  className="block w-3.5 h-3.5 rounded-full border-2 border-white shrink-0 mt-1.5"
                  style={{ boxShadow: `0 0 0 2px ${ev.color}` }}
                  aria-hidden="true"
                />
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="text-sm font-medium text-slate-800">{ev.title}</div>
                  {ev.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{ev.description}</p>
                  )}
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <Badge tone="slate">{KIND_LABELS[ev.kind] ?? ev.kind}</Badge>
                    {ev.academic_year && <span>· Année {ev.academic_year.name}</span>}
                  </div>
                </div>
                {canManage && (
                  <div className="shrink-0 flex gap-1">
                    <Button size="xs" variant="ghost" icon={Pencil} onClick={() => openEdit(ev)}>Modifier</Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      icon={Trash2}
                      onClick={() => handleDelete(ev)}
                      loading={deleteMutation.isPending && deleteMutation.variables === ev.id}
                      className="text-red-600 hover:bg-red-50"
                    >
                      Supprimer
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  )
}
