import api from '../../lib/axios'

export async function listMyNotifications({ page = 1, perPage = 15, unreadOnly } = {}) {
  const res = await api.get('/api/me/notifications', {
    params: { page, per_page: perPage, unread_only: unreadOnly ? 1 : undefined },
  })
  return res.data
}

export async function getMyUnreadCount() {
  const res = await api.get('/api/me/notifications/unread-count')
  return res.data.data.count
}

export async function markNotificationAsRead(id) {
  const res = await api.patch(`/api/me/notifications/${id}/read`)
  return res.data.data
}

export async function markAllNotificationsAsRead() {
  const res = await api.post('/api/me/notifications/read-all')
  return res.data.data.marked_count
}

export async function deleteNotification(id) {
  await api.delete(`/api/me/notifications/${id}`)
}
