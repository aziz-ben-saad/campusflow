import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import LevelsPage from './LevelsPage'

vi.mock('./api', () => ({
  listLevels: vi.fn().mockResolvedValue({
    data: [
      { id: 1, name: 'L1', rank: 1 },
      { id: 2, name: 'L2', rank: 2 },
      { id: 3, name: 'M1', rank: 4 },
    ],
    meta: { current_page: 1, last_page: 1, total: 3, per_page: 15 },
  }),
  createLevel: vi.fn().mockResolvedValue({}),
  updateLevel: vi.fn().mockResolvedValue({}),
  deleteLevel: vi.fn().mockResolvedValue(undefined),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <LevelsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders levels with their rank', async () => {
  renderPage()
  expect(await screen.findByText('L1')).toBeInTheDocument()
  expect(screen.getByText('L2')).toBeInTheDocument()
  expect(screen.getByText('M1')).toBeInTheDocument()
})

test('shows admin action buttons for admin user', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('L1')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(3)
})

test('hides admin actions for non-admin user', async () => {
  renderPage(fakeStudent)
  await screen.findByText('L1')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('L1')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByLabelText(/^Nom/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Nom/)).not.toBeInTheDocument()
})
