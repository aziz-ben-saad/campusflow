import api from '../../lib/axios'

export async function listNews({ page = 1, perPage = 15, filter } = {}) {
  const res = await api.get('/api/news', {
    params: { page, per_page: perPage, filter },
  })
  return res.data
}

export async function getNews(id) {
  const res = await api.get(`/api/news/${id}`)
  return res.data.data
}

export async function createNews(payload) {
  const res = await api.post('/api/news', payload)
  return res.data.data
}

export async function updateNews(id, payload) {
  const res = await api.patch(`/api/news/${id}`, payload)
  return res.data.data
}

export async function deleteNews(id) {
  await api.delete(`/api/news/${id}`)
}

export async function restoreNews(id) {
  const res = await api.post(`/api/news/${id}/restore`)
  return res.data.data
}
