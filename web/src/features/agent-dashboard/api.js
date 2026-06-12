import api from '../../lib/axios'

export async function getAgentDashboard() {
  const res = await api.get('/api/dashboards/agent')
  return res.data.data
}
