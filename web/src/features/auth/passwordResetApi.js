import api from '../../lib/axios'

export async function requestPasswordReset(email) {
  const res = await api.post('/api/forgot-password', { email })
  return res.data
}

export async function resetPassword({ token, email, password, password_confirmation }) {
  const res = await api.post('/api/reset-password', {
    token,
    email,
    password,
    password_confirmation,
  })
  return res.data
}
