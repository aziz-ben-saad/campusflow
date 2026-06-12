import api from '../../lib/axios'

export async function listSubjects({ page = 1, perPage = 15, departmentId, levelId } = {}) {
  const params = { page, per_page: perPage }
  if (departmentId) params.department_id = departmentId
  if (levelId) params.level_id = levelId
  const res = await api.get('/api/subjects', { params })
  return res.data
}

export async function createSubject(data) {
  const res = await api.post('/api/subjects', data)
  return res.data.data
}

export async function updateSubject(id, data) {
  const res = await api.patch(`/api/subjects/${id}`, data)
  return res.data.data
}

export async function deleteSubject(id) {
  await api.delete(`/api/subjects/${id}`)
}

export async function syncSubjectTeachers(subjectId, teacherIds) {
  const res = await api.put(`/api/subjects/${subjectId}/teachers`, { teacher_ids: teacherIds })
  return res.data.data
}
