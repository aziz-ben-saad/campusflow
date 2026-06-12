import api from '../../lib/axios'

export async function listSpecialties({ page = 1, perPage = 15, departmentId } = {}) {
  const params = { page, per_page: perPage }
  if (departmentId) {
    params.department_id = departmentId
  }
  const res = await api.get('/api/specialties', { params })
  return res.data
}

export async function createSpecialty(data) {
  const res = await api.post('/api/specialties', data)
  return res.data.data
}

export async function updateSpecialty(id, data) {
  const res = await api.patch(`/api/specialties/${id}`, data)
  return res.data.data
}

export async function deleteSpecialty(id) {
  await api.delete(`/api/specialties/${id}`)
}

export async function setSpecialtyHeadTeacher(id, teacherId) {
  const res = await api.put(`/api/specialties/${id}/head-teacher`, { teacher_id: teacherId })
  return res.data.data
}
