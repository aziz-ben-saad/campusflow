import api from '../../lib/axios'

export async function getAbsenceStats({
  classGroupId,
  studentId,
  subjectId,
  from,
  to,
  breakdown,
} = {}) {
  const res = await api.get('/api/stats/absences', {
    params: {
      class_group_id: classGroupId,
      student_id: studentId,
      subject_id: subjectId,
      from,
      to,
      breakdown,
    },
  })
  return res.data.data
}
