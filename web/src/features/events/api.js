import api from '../../lib/axios'

export async function listEvents({ page = 1, perPage = 15, filter } = {}) {
  const res = await api.get('/api/events', {
    params: { page, per_page: perPage, filter },
  })
  return res.data
}

export async function getEvent(id) {
  const res = await api.get(`/api/events/${id}`)
  return res.data.data
}

export async function createEvent(payload) {
  const res = await api.post('/api/events', payload)
  return res.data.data
}

export async function updateEvent(id, payload) {
  const res = await api.patch(`/api/events/${id}`, payload)
  return res.data.data
}

export async function deleteEvent(id) {
  await api.delete(`/api/events/${id}`)
}

export async function restoreEvent(id) {
  const res = await api.post(`/api/events/${id}/restore`)
  return res.data.data
}

export async function cancelEvent(id, { reason } = {}) {
  const res = await api.post(`/api/events/${id}/cancel`, { reason: reason || null })
  return res.data.data
}

export async function registerToEvent(eventId) {
  const res = await api.post(`/api/me/events/${eventId}/register`)
  return res.data.data
}

export async function unregisterFromEvent(eventId) {
  await api.delete(`/api/me/events/${eventId}/register`)
}
