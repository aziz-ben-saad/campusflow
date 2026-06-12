import api from '../../lib/axios'

export async function listAcademicCalendarEvents({ academicYearId, perPage = 200 } = {}) {
  const params = { per_page: perPage }
  if (academicYearId) params.academic_year_id = academicYearId
  const res = await api.get('/api/academic-calendar-events', { params })
  return res.data
}

export async function createAcademicCalendarEvent(data) {
  const res = await api.post('/api/academic-calendar-events', data)
  return res.data.data
}

export async function updateAcademicCalendarEvent(id, data) {
  const res = await api.patch(`/api/academic-calendar-events/${id}`, data)
  return res.data.data
}

export async function deleteAcademicCalendarEvent(id) {
  await api.delete(`/api/academic-calendar-events/${id}`)
}
