import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Upload, X as XIcon } from 'lucide-react'
import Modal from '../../ui/Modal'
import Button from '../../ui/Button'
import { Field, Input, Select, Textarea } from '../../ui/Field'
import { LoadingBlock } from '../../ui/Loading'
import { listSubjects } from '../subjects/api'
import { listClassGroups } from '../class-groups/api'
import { uploadCourseMaterial } from './api'

const PERIODS = ['Semestre 1', 'Semestre 2', 'Annuel']

function formatBytes(n) {
  if (!n && n !== 0) return ''
  if (n < 1024) return `${n} o`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} Ko`
  return `${(n / 1024 / 1024).toFixed(1)} Mo`
}

export default function UploadCourseMaterialModal({ onClose }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    subject_id: '',
    class_group_id: '',
    title: '',
    description: '',
    period: 'Semestre 2',
  })
  const [files, setFiles] = useState([])
  const [errors, setErrors] = useState({})

  const subjectsQuery = useQuery({
    queryKey: ['subjects', { perPage: 100 }],
    queryFn: () => listSubjects({ perPage: 100 }),
  })
  const groupsQuery = useQuery({
    queryKey: ['class-groups', { perPage: 100 }],
    queryFn: () => listClassGroups({ perPage: 100 }),
  })

  const mutation = useMutation({
    mutationFn: () => uploadCourseMaterial({
      subjectId: Number(form.subject_id),
      classGroupId: Number(form.class_group_id),
      title: form.title.trim(),
      description: form.description.trim() || null,
      period: form.period.trim() || null,
      files,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['course-materials'] })
      queryClient.invalidateQueries({ queryKey: ['me', 'course-materials'] })
      onClose()
    },
    onError: (err) => {
      const apiErrors = err?.response?.data?.errors ?? {}
      const flat = {}
      Object.entries(apiErrors).forEach(([k, v]) => { flat[k] = Array.isArray(v) ? v[0] : v })
      setErrors(flat)
    },
  })

  function addFiles(list) {
    const incoming = Array.from(list || [])
    setFiles((prev) => [...prev, ...incoming])
  }

  function removeFile(idx) {
    setFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  function submit(e) {
    e.preventDefault()
    setErrors({})
    if (files.length === 0) {
      setErrors({ files: 'Veuillez joindre au moins un fichier.' })
      return
    }
    mutation.mutate()
  }

  const subjects = subjectsQuery.data?.data ?? []
  const groups = groupsQuery.data?.data ?? []
  const isLoadingRefs = subjectsQuery.isLoading || groupsQuery.isLoading

  return (
    <Modal open={true} onClose={onClose} title="Envoyer un cours" size="xl">
      {isLoadingRefs ? (
        <LoadingBlock />
      ) : (
        <form onSubmit={submit} aria-label="Envoyer un cours" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Matière" required error={errors.subject_id}>
              <Select
                required
                value={form.subject_id}
                onChange={(e) => setForm((f) => ({ ...f, subject_id: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}{s.code ? ` (${s.code})` : ''}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Groupe" required error={errors.class_group_id}>
              <Select
                required
                value={form.class_group_id}
                onChange={(e) => setForm((f) => ({ ...f, class_group_id: e.target.value }))}
              >
                <option value="">— Choisir —</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <Field label="Titre du dossier" required error={errors.title}>
                <Input
                  required
                  maxLength={200}
                  placeholder="Ex : Chap1 + Chap2 + TD1 + TD2"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </Field>
            </div>
            <Field label="Période" error={errors.period}>
              <Select
                value={form.period}
                onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))}
              >
                {PERIODS.map((p) => <option key={p} value={p}>{p}</option>)}
              </Select>
            </Field>
          </div>

          <Field
            label="Contenu"
            hint="Description ou résumé du dossier de cours."
            error={errors.description}
          >
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Plan du cours, prérequis, consignes…"
            />
          </Field>

          <Field
            label="Documents"
            required
            hint="PDF, Word, PowerPoint, Excel, image ou archive (max 20 Mo par fichier, 10 fichiers max)."
            error={errors.files}
          >
            <input
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.rar,.png,.jpg,.jpeg"
              onChange={(e) => addFiles(e.target.files)}
              className="block w-full text-sm text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
            />
          </Field>

          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm"
                >
                  <span className="truncate min-w-0 flex-1">
                    <span className="font-medium text-slate-800">{f.name}</span>
                    <span className="ml-2 text-xs text-slate-500">{formatBytes(f.size)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="p-1 rounded hover:bg-slate-200 text-slate-500"
                    aria-label={`Retirer ${f.name}`}
                  >
                    <XIcon size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {mutation.error && Object.keys(errors).length === 0 && (
            <div role="alert" className="px-3 py-2 rounded-md bg-red-50 border border-red-200 text-red-800 text-sm">
              {mutation.error?.response?.data?.message ?? "Échec de l'envoi."}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={onClose} disabled={mutation.isPending}>
              Annuler
            </Button>
            <Button variant="success" type="submit" icon={Upload} loading={mutation.isPending}>
              Envoyer
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
