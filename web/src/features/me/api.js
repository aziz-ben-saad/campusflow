import api from '../../lib/axios'

export async function getMyStudent() {
  const res = await api.get('/api/me/student')
  return res.data.data
}

export async function getMyDashboard() {
  const res = await api.get('/api/me/dashboard')
  return res.data.data
}

export async function getMySchedule({ from, to } = {}) {
  const res = await api.get('/api/me/schedule', { params: { from, to } })
  return res.data
}

export async function getMyAbsenceStats({ from, to, breakdown } = {}) {
  const res = await api.get('/api/me/stats/absences', { params: { from, to, breakdown } })
  return res.data.data
}

export async function listMyEnrollments({ page = 1, perPage = 50 } = {}) {
  const res = await api.get('/api/me/enrollments', {
    params: { page, per_page: perPage },
  })
  return res.data
}

export async function listMySessions({ page = 1, perPage = 50, from, to } = {}) {
  const res = await api.get('/api/me/sessions', {
    params: { page, per_page: perPage, from, to },
  })
  return res.data
}

export async function getSessionAttendance(sessionId) {
  const res = await api.get(`/api/course-sessions/${sessionId}/attendance`)
  return res.data.data
}

export async function bulkUpsertAttendance(sessionId, absences) {
  const res = await api.post(`/api/course-sessions/${sessionId}/attendance`, { absences })
  return res.data.data
}

export async function listMyAbsences({ page = 1, perPage = 15, status } = {}) {
  const res = await api.get('/api/me/absences', {
    params: { page, per_page: perPage, status },
  })
  return res.data
}

export async function updateMyProfile(payload) {
  const res = await api.patch('/api/me/profile', payload)
  return res.data.data
}

export async function uploadMyAvatar(file) {
  const fd = new FormData()
  fd.append('avatar', file)
  const res = await api.post('/api/me/avatar', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}

export async function deleteMyAvatar() {
  const res = await api.delete('/api/me/avatar')
  return res.data.data
}

export async function listMyEventRegistrations({ page = 1, perPage = 50, status } = {}) {
  const res = await api.get('/api/me/event-registrations', {
    params: { page, per_page: perPage, status },
  })
  return res.data
}

export async function uploadMyJustification(absenceId, { reason, file }) {
  const formData = new FormData()
  formData.append('reason', reason)
  formData.append('file', file)
  const res = await api.post(`/api/me/absences/${absenceId}/justification`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}

export async function deleteMyJustification(justificationId) {
  await api.delete(`/api/me/justifications/${justificationId}`)
}

export async function listMyCertificateRequests({ page = 1, perPage = 15 } = {}) {
  const res = await api.get('/api/me/certificate-requests', {
    params: { page, per_page: perPage },
  })
  return res.data
}

export async function createMyCertificateRequest({ type, reason }) {
  const res = await api.post('/api/me/certificate-requests', { type, reason })
  return res.data.data
}
