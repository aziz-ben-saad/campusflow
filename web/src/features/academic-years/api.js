import api from '../../lib/axios'

export async function listAcademicYears({ page = 1, perPage = 15 } = {}) {
  const res = await api.get('/api/academic-years', {
    params: { page, per_page: perPage },
  })
  return res.data
}

export async function createAcademicYear(data) {
  const res = await api.post('/api/academic-years', data)
  return res.data.data
}

export async function updateAcademicYear(id, data) {
  const res = await api.patch(`/api/academic-years/${id}`, data)
  return res.data.data
}

export async function deleteAcademicYear(id) {
  await api.delete(`/api/academic-years/${id}`)
}
