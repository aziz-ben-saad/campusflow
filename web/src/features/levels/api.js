import api from '../../lib/axios'

export async function listLevels({ page = 1, perPage = 15 } = {}) {
  const res = await api.get('/api/levels', {
    params: { page, per_page: perPage },
  })
  return res.data
}

export async function createLevel(data) {
  const res = await api.post('/api/levels', data)
  return res.data.data
}

export async function updateLevel(id, data) {
  const res = await api.patch(`/api/levels/${id}`, data)
  return res.data.data
}

export async function deleteLevel(id) {
  await api.delete(`/api/levels/${id}`)
}
