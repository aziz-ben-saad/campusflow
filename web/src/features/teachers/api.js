import api from '../../lib/axios'

export async function listTeachers({ page = 1, perPage = 15, q } = {}) {
  const res = await api.get('/api/teachers', {
    params: { page, per_page: perPage, q },
  })
  return res.data
}

export async function createTeacher(payload) {
  const res = await api.post('/api/teachers', payload)
  return res.data.data
}

export async function updateTeacher(id, payload) {
  const res = await api.patch(`/api/teachers/${id}`, payload)
  return res.data.data
}

export async function deleteTeacher(id) {
  await api.delete(`/api/teachers/${id}`)
}
