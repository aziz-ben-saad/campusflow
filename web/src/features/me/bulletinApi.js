import api from '../../lib/axios'

export async function getMyBulletin() {
  const res = await api.get('/api/me/bulletin')
  return res.data.data
}
