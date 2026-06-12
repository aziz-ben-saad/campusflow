import api from '../../lib/axios'

export async function getMyTeacher() {
  const res = await api.get('/api/me/teacher')
  return res.data.data
}

export async function listMyTeacherStudents({ page = 1, perPage = 15, classGroupId } = {}) {
  const params = { page, per_page: perPage }
  if (classGroupId) params.class_group_id = classGroupId
  const res = await api.get('/api/me/teacher-students', { params })
  return res.data
}
