import api from '../../lib/axios'

export async function listClassGroups({ page = 1, perPage = 15, academicYearId } = {}) {
  const params = { page, per_page: perPage }
  if (academicYearId) {
    params.academic_year_id = academicYearId
  }
  const res = await api.get('/api/class-groups', { params })
  return res.data
}

export async function createClassGroup(data) {
  const res = await api.post('/api/class-groups', data)
  return res.data.data
}

export async function updateClassGroup(id, data) {
  const res = await api.patch(`/api/class-groups/${id}`, data)
  return res.data.data
}

export async function deleteClassGroup(id) {
  await api.delete(`/api/class-groups/${id}`)
}

export async function listClassGroupStudents({ id, page = 1, perPage = 15, academicYearId } = {}) {
  const params = { page, per_page: perPage }
  if (academicYearId) params.academic_year_id = academicYearId
  const res = await api.get(`/api/class-groups/${id}/students`, { params })
  return res.data
}

export async function setClassGroupHeadTeacher(id, teacherId) {
  const res = await api.put(`/api/class-groups/${id}/head-teacher`, { teacher_id: teacherId })
  return res.data.data
}

export async function syncClassGroupSubjects(id, subjectIds) {
  const res = await api.put(`/api/class-groups/${id}/subjects`, { subject_ids: subjectIds })
  return res.data.data
}

export async function getClassGroupDashboard(id) {
  const res = await api.get(`/api/class-groups/${id}/dashboard`)
  return res.data.data
}

export function classGroupStudentsExportUrl(id, { academicYearId } = {}) {
  const params = new URLSearchParams()
  if (academicYearId) params.set('academic_year_id', String(academicYearId))
  const qs = params.toString()
  return `/api/class-groups/${id}/students/export.csv${qs ? '?' + qs : ''}`
}

export async function distributeClassGroups({
  academicYearId,
  departmentId,
  specialtyId,
  levelId,
  force = false,
}) {
  const res = await api.post('/api/class-groups/distribute', {
    academic_year_id: academicYearId,
    department_id: departmentId,
    specialty_id: specialtyId ?? null,
    level_id: levelId,
    force,
  })
  return res.data.data
}
