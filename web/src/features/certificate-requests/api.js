import api from '../../lib/axios'

export async function listCertificateRequests({ page = 1, perPage = 15, status, type } = {}) {
  const res = await api.get('/api/certificate-requests', {
    params: { page, per_page: perPage, status, type },
  })
  return res.data
}

export async function processCertificateRequest(id, { status, agent_note }) {
  const res = await api.patch(`/api/certificate-requests/${id}/process`, {
    status,
    agent_note: agent_note ?? null,
  })
  return res.data.data
}
