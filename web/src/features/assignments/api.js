import api from '../../lib/axios'

export async function listAssignments({ page = 1, perPage = 15, subjectId, classGroupId, status } = {}) {
  const params = { page, per_page: perPage }
  if (subjectId) params.subject_id = subjectId
  if (classGroupId) params.class_group_id = classGroupId
  if (status) params.status = status
  const res = await api.get('/api/assignments', { params })
  return res.data
}

export async function getAssignment(id) {
  const res = await api.get(`/api/assignments/${id}`)
  return res.data.data
}

export async function createAssignment(data) {
  const res = await api.post('/api/assignments', data)
  return res.data.data
}

export async function updateAssignment(id, data) {
  const res = await api.patch(`/api/assignments/${id}`, data)
  return res.data.data
}

export async function deleteAssignment(id) {
  await api.delete(`/api/assignments/${id}`)
}

export async function bulkGradeAssignment(id, grades) {
  const res = await api.post(`/api/assignments/${id}/grades`, { grades })
  return res.data.data
}

export async function publishAssignment(id, { unpublish = false } = {}) {
  const res = await api.post(`/api/assignments/${id}/publish`, { unpublish })
  return res.data.data
}

export async function rejectAssignment(id, note = null) {
  const res = await api.post(`/api/assignments/${id}/reject`, { note })
  return res.data.data
}

export async function submitAssignment(id) {
  const res = await api.post(`/api/assignments/${id}/submit`)
  return res.data.data
}

export async function uploadExamPaper(id, file) {
  const formData = new FormData()
  formData.append('file', file)
  const res = await api.post(`/api/assignments/${id}/exam-paper`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}

export async function deleteExamPaper(id) {
  await api.delete(`/api/assignments/${id}/exam-paper`)
}

export async function markExamPaperPrinted(id) {
  const res = await api.post(`/api/assignments/${id}/exam-paper/printed`)
  return res.data.data
}

export function examPaperFileUrl(id) {
  return `/api/assignments/${id}/exam-paper/file`
}

/**
 * Programmatic download — fetches the PDF as a blob through axios (same auth
 * + same proxy setup as the rest of the app) then triggers the browser's
 * download dialog. More reliable than a plain <a href> click which can hit
 * SameSite-cookie / proxy quirks in dev or production.
 */
export async function downloadExamPaperFile(id, fallbackName = 'sujet.pdf') {
  const res = await api.get(`/api/assignments/${id}/exam-paper/file`, {
    responseType: 'blob',
  })
  const dispo = res.headers?.['content-disposition'] ?? ''
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(dispo)
  const filename = match ? decodeURIComponent(match[1]) : fallbackName

  const blob = new Blob([res.data], { type: res.data?.type || 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export async function listMyGrades({ page = 1, perPage = 50, subjectId } = {}) {
  const params = { page, per_page: perPage }
  if (subjectId) params.subject_id = subjectId
  const res = await api.get('/api/me/grades', { params })
  return res.data
}
