import api from '../../lib/axios'

export async function listEnrollments({
  page = 1,
  perPage = 15,
  studentId,
  academicYearId,
} = {}) {
  const params = { page, per_page: perPage }
  if (studentId) params.student_id = studentId
  if (academicYearId) params.academic_year_id = academicYearId
  const res = await api.get('/api/enrollments', { params })
  return res.data
}

export async function createEnrollment(data) {
  const res = await api.post('/api/enrollments', data)
  return res.data.data
}

export async function updateEnrollment(id, data) {
  const res = await api.patch(`/api/enrollments/${id}`, data)
  return res.data.data
}

export async function deleteEnrollment(id) {
  await api.delete(`/api/enrollments/${id}`)
}
