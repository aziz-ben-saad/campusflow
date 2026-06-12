import api from '../../lib/axios'

export async function sendChatMessage({ messages }) {
  const { data } = await api.post('/api/chat', { messages })
  return data
}
