import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import DepartmentsPage from './DepartmentsPage'

vi.mock('./api', () => ({
  listDepartments: vi.fn().mockResolvedValue({
    data: [
      { id: 1, name: 'Informatique', code: 'INFO', description: null },
      { id: 2, name: 'Génie Civil', code: 'GC', description: null },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createDepartment: vi.fn().mockResolvedValue({ id: 3, name: 'GM', code: 'GM', description: null }),
  updateDepartment: vi.fn().mockResolvedValue({}),
  deleteDepartment: vi.fn().mockResolvedValue(undefined),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <DepartmentsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders the list of departments', async () => {
  renderPage()
  expect(await screen.findByText('Informatique')).toBeInTheDocument()
  expect(screen.getByText('Génie Civil')).toBeInTheDocument()
  expect(screen.getByText('INFO')).toBeInTheDocument()
  expect(screen.getByText('GC')).toBeInTheDocument()
})

test('shows admin action buttons for admin user', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Informatique')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(2)
  expect(screen.getAllByText('Supprimer')).toHaveLength(2)
})

test('hides admin actions for non-admin user', async () => {
  renderPage(fakeStudent)
  await screen.findByText('Informatique')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
  expect(screen.queryByText('Modifier')).not.toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Informatique')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByPlaceholderText('Nom')).toBeInTheDocument()
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByPlaceholderText('Nom')).not.toBeInTheDocument()
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
})

test('Modifier pre-fills the form with existing values', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Informatique')

  await user.click(screen.getAllByText('Modifier')[0])
  expect(await screen.findByDisplayValue('Informatique')).toBeInTheDocument()
  expect(screen.getByDisplayValue('INFO')).toBeInTheDocument()
})
