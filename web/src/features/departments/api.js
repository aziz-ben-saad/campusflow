import api from '../../lib/axios'

export async function listDepartments({ page = 1, perPage = 15 } = {}) {
  const res = await api.get('/api/departments', {
    params: { page, per_page: perPage },
  })
  return res.data
}

export async function createDepartment(data) {
  const res = await api.post('/api/departments', data)
  return res.data.data
}

export async function updateDepartment(id, data) {
  const res = await api.patch(`/api/departments/${id}`, data)
  return res.data.data
}

export async function deleteDepartment(id) {
  await api.delete(`/api/departments/${id}`)
}
