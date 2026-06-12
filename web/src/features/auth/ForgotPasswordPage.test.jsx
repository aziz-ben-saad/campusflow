import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import ForgotPasswordPage from './ForgotPasswordPage'
import { requestPasswordReset } from './passwordResetApi'

vi.mock('./passwordResetApi', () => ({
  requestPasswordReset: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => requestPasswordReset.mockReset())

test('renders the email field and submit button', () => {
  renderPage()
  expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /envoyer le lien/i })).toBeInTheDocument()
})

test('submitting calls requestPasswordReset and shows success', async () => {
  requestPasswordReset.mockResolvedValueOnce({ message: 'ok' })
  renderPage()

  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'test@user.com' } })
  fireEvent.click(screen.getByRole('button', { name: /envoyer le lien/i }))

  await waitFor(() => expect(requestPasswordReset).toHaveBeenCalledWith('test@user.com'))
  expect(await screen.findByText(/un email vient de partir/i)).toBeInTheDocument()
})
