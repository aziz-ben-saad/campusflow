import Badge from '../../ui/Badge'

export const KIND_LABEL = {
  course: 'Cours',
  td: 'TD',
  tp: 'TP',
  exam: 'Examen',
}

export const KIND_TONE = {
  course: 'sky',
  td: 'indigo',
  tp: 'emerald',
  exam: 'red',
}

export const KIND_OPTIONS = [
  { value: 'course', label: 'Cours' },
  { value: 'td', label: 'TD (travaux dirigés)' },
  { value: 'tp', label: 'TP (travaux pratiques)' },
  { value: 'exam', label: 'Examen' },
]

export function KindBadge({ kind, className = '' }) {
  if (!kind) return null
  return (
    <Badge tone={KIND_TONE[kind] ?? 'slate'} className={className}>
      {KIND_LABEL[kind] ?? kind}
    </Badge>
  )
}
