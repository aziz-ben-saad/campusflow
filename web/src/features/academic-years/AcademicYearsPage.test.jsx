import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import AcademicYearsPage from './AcademicYearsPage'

vi.mock('./api', () => ({
  listAcademicYears: vi.fn().mockResolvedValue({
    data: [
      { id: 1, name: '2025-2026', starts_on: '2025-09-01', ends_on: '2026-06-30', is_current: true },
      { id: 2, name: '2024-2025', starts_on: '2024-09-01', ends_on: '2025-06-30', is_current: false },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createAcademicYear: vi.fn().mockResolvedValue({}),
  updateAcademicYear: vi.fn().mockResolvedValue({}),
  deleteAcademicYear: vi.fn().mockResolvedValue(undefined),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <AcademicYearsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders academic years and marks the current one', async () => {
  renderPage()
  expect(await screen.findByText('2025-2026')).toBeInTheDocument()
  expect(screen.getByText('2024-2025')).toBeInTheDocument()
  expect(screen.getByText(/en cours/i)).toBeInTheDocument()
})

test('shows admin action buttons for admin user', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('2025-2026')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(2)
})

test('hides admin actions for non-admin user', async () => {
  renderPage(fakeStudent)
  await screen.findByText('2025-2026')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('2025-2026')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByLabelText(/^Nom/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Nom/)).not.toBeInTheDocument()
})
