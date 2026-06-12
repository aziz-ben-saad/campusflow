import api from '../../lib/axios'

export async function listJustifications({ page = 1, perPage = 15, status } = {}) {
  const res = await api.get('/api/justifications', {
    params: { page, per_page: perPage, status },
  })
  return res.data
}

export async function validateJustification(id, { status, validation_note }) {
  const res = await api.patch(`/api/justifications/${id}/validate`, {
    status,
    validation_note: validation_note ?? null,
  })
  return res.data.data
}

export async function bulkValidateJustifications({ ids, status, validation_note }) {
  const res = await api.post('/api/justifications/bulk-validate', {
    ids,
    status,
    validation_note: validation_note ?? null,
  })
  return res.data.data
}

export function justificationFileUrl(id) {
  return `/api/justifications/${id}/file`
}
