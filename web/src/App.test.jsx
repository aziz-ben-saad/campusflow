import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import App from './App'
import { AuthProvider } from './features/auth/AuthProvider'

vi.mock('./lib/axios', () => ({
  default: {
    get: vi.fn().mockRejectedValue({ response: { status: 401 } }),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}))

test('renders the LoginPage on /login', async () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(
    await screen.findByRole('heading', { name: /connexion/i }),
  ).toBeInTheDocument()
})
