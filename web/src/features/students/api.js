import api from '../../lib/axios'

export async function listStudents({ page = 1, perPage = 15, search } = {}) {
  const params = { page, per_page: perPage }
  if (search && search.trim() !== '') params.search = search.trim()
  const res = await api.get('/api/students', { params })
  return res.data
}

export async function createStudent(data) {
  const res = await api.post('/api/students', data)
  return res.data.data
}

export async function updateStudent(id, data) {
  const res = await api.patch(`/api/students/${id}`, data)
  return res.data.data
}

export async function deleteStudent(id) {
  await api.delete(`/api/students/${id}`)
}

export async function listStudentAuditLogs(studentId, { page = 1, perPage = 25 } = {}) {
  const res = await api.get('/api/audit-logs', {
    params: { auditable_type: 'Student', auditable_id: studentId, page, per_page: perPage },
  })
  return res.data
}

export function studentExportUrl({ classGroupId } = {}) {
  const qs = classGroupId ? `?class_group_id=${classGroupId}` : ''
  return `/api/students/export${qs}`
}

export async function importStudents(file) {
  const fd = new FormData()
  fd.append('file', file)
  const res = await api.post('/api/students/import', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.data
}
