import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import ResetPasswordPage from './ResetPasswordPage'
import { resetPassword } from './passwordResetApi'

vi.mock('./passwordResetApi', () => ({
  resetPassword: vi.fn(),
}))

function renderRoute(initialEntry = '/reset-password?token=abc&email=user@test.com') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<div>LOGIN_PAGE</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => resetPassword.mockReset())

test('shows the linked email and password fields when token + email present', () => {
  renderRoute()
  expect(screen.getByText(/user@test.com/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Nouveau mot de passe/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Confirmer le mot de passe/)).toBeInTheDocument()
})

test('warns when token or email is missing in the URL', () => {
  renderRoute('/reset-password')
  expect(screen.getByRole('alert')).toHaveTextContent(/lien est incomplet/i)
})

test('submits password + confirmation and shows success', async () => {
  resetPassword.mockResolvedValueOnce({ message: 'ok' })
  renderRoute()

  fireEvent.change(screen.getByLabelText(/^Nouveau mot de passe/), { target: { value: 'new-strong-pw-1' } })
  fireEvent.change(screen.getByLabelText(/^Confirmer le mot de passe/), { target: { value: 'new-strong-pw-1' } })
  fireEvent.click(screen.getByRole('button', { name: /^réinitialiser$/i }))

  await waitFor(() => expect(resetPassword).toHaveBeenCalledWith({
    token: 'abc',
    email: 'user@test.com',
    password: 'new-strong-pw-1',
    password_confirmation: 'new-strong-pw-1',
  }))
  expect(await screen.findByText(/Mot de passe réinitialisé/i)).toBeInTheDocument()
})
