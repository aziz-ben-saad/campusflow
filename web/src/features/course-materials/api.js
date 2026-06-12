import api from '../../lib/axios'

export async function listCourseMaterials({ page = 1, perPage = 25, subjectId, classGroupId } = {}) {
  const params = { page, per_page: perPage }
  if (subjectId) params.subject_id = subjectId
  if (classGroupId) params.class_group_id = classGroupId
  const res = await api.get('/api/course-materials', { params })
  return res.data
}

export async function listMyCourseMaterials({ page = 1, perPage = 25, subjectId } = {}) {
  const params = { page, per_page: perPage }
  if (subjectId) params.subject_id = subjectId
  const res = await api.get('/api/me/course-materials', { params })
  return res.data
}

export async function getCourseMaterial(id) {
  const res = await api.get(`/api/course-materials/${id}`)
  return res.data.data
}

export async function uploadCourseMaterial({ subjectId, classGroupId, title, description, period, files }) {
  const formData = new FormData()
  formData.append('subject_id', String(subjectId))
  formData.append('class_group_id', String(classGroupId))
  formData.append('title', title)
  if (description) formData.append('description', description)
  if (period) formData.append('period', period)
  for (const f of files) {
    formData.append('files[]', f)
  }
  const res = await api.post('/api/course-materials', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}

export async function deleteCourseMaterial(id) {
  await api.delete(`/api/course-materials/${id}`)
}

export function courseMaterialDocumentUrl(materialId, documentId) {
  return `/api/course-materials/${materialId}/documents/${documentId}/file`
}

export async function listCourseMaterialComments(materialId) {
  const res = await api.get(`/api/course-materials/${materialId}/comments`)
  return res.data
}

export async function postCourseMaterialComment(materialId, body) {
  const res = await api.post(`/api/course-materials/${materialId}/comments`, { body })
  return res.data.data
}

export async function deleteCourseMaterialComment(materialId, commentId) {
  await api.delete(`/api/course-materials/${materialId}/comments/${commentId}`)
}
