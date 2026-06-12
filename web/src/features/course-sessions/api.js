import api from '../../lib/axios'

export async function listCourseSessions({
  page = 1,
  perPage = 15,
  teacherId,
  classGroupId,
  subjectId,
  from,
  to,
} = {}) {
  const params = { page, per_page: perPage }
  if (teacherId) params.teacher_id = teacherId
  if (classGroupId) params.class_group_id = classGroupId
  if (subjectId) params.subject_id = subjectId
  if (from) params.from = from
  if (to) params.to = to
  const res = await api.get('/api/course-sessions', { params })
  return res.data
}

export async function getCourseSession(id) {
  const res = await api.get(`/api/course-sessions/${id}`)
  return res.data.data
}

export async function createCourseSession(data) {
  const res = await api.post('/api/course-sessions', data)
  return res.data.data
}

export async function updateCourseSession(id, data) {
  const res = await api.patch(`/api/course-sessions/${id}`, data)
  return res.data.data
}

export async function deleteCourseSession(id) {
  await api.delete(`/api/course-sessions/${id}`)
}

export async function listCourseSessionAuditLogs(id) {
  const res = await api.get(`/api/course-sessions/${id}/audit-logs`)
  return res.data.data
}

export async function duplicateWeek({
  sourceWeekStart,
  targetWeeksStart,
  targetWeeksEnd,
  classGroupId,
}) {
  const payload = {
    source_week_start: sourceWeekStart,
    target_weeks_start: targetWeeksStart,
    target_weeks_end: targetWeeksEnd,
  }
  if (classGroupId) payload.class_group_id = classGroupId
  const res = await api.post('/api/course-sessions/duplicate-week', payload)
  return res.data
}
