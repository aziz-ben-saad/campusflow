import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import StudentsPage from './StudentsPage'

vi.mock('./api', () => ({
  listStudents: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        student_number: 'ETU-20250001',
        birth_date: null,
        gender: 'F',
        phone: null,
        user: { id: 10, name: 'Imen Trabelsi', email: 'imen.trabelsi@etu.test' },
      },
      {
        id: 2,
        student_number: 'ETU-20250042',
        birth_date: null,
        gender: null,
        phone: null,
        user: { id: 11, name: 'Salma Mansouri', email: 'salma.mansouri@etu.test' },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createStudent: vi.fn().mockResolvedValue({}),
  updateStudent: vi.fn().mockResolvedValue({}),
  deleteStudent: vi.fn().mockResolvedValue(undefined),
  studentExportUrl: () => '/api/students/export',
  importStudents: vi.fn(),
  listStudentAuditLogs: vi.fn().mockResolvedValue({
    data: [
      {
        id: 100,
        event: 'updated',
        user_id: 1,
        old_values: { phone: '+216OLD' },
        new_values: { phone: '+216NEW' },
        ip_address: '127.0.0.1',
        created_at: '2026-05-04T18:30:00.000000Z',
        user: { id: 1, name: 'Admin', email: 'admin@test.com' },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 50 },
  }),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeAgent = { id: 3, name: 'Agent', email: 'agent@test.com', roles: ['agent'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <StudentsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders students with name + student number + email', async () => {
  renderPage()
  expect(await screen.findByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('Salma Mansouri')).toBeInTheDocument()
  expect(screen.getByText('ETU-20250001')).toBeInTheDocument()
  expect(screen.getByText(/imen\.trabelsi@etu\.test/)).toBeInTheDocument()
})

test('shows management actions for admin', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(2)
})

test('shows management actions for agent', async () => {
  renderPage(fakeAgent)
  await screen.findByText('Imen Trabelsi')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
})

test('hides management actions for student', async () => {
  renderPage(fakeStudent)
  await screen.findByText('Imen Trabelsi')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
  expect(screen.queryByText('Modifier')).not.toBeInTheDocument()
})

test('+ Nouveau opens form with user fields; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByLabelText(/^Nom complet/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Email/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Numéro étudiant/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Nom complet/)).not.toBeInTheDocument()
})

test('Modifier shows student-only fields without user fields', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')

  await user.click(screen.getAllByText('Modifier')[0])
  await screen.findByDisplayValue('ETU-20250001')
  expect(screen.queryByLabelText(/^Nom complet/)).not.toBeInTheDocument()
  expect(screen.queryByLabelText(/^Email/)).not.toBeInTheDocument()
})

test('Historique button is admin-only and opens the audit modal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')

  const buttons = screen.getAllByText('Historique')
  expect(buttons).toHaveLength(2)

  await user.click(buttons[0])
  expect(await screen.findByText('Modification')).toBeInTheDocument()
  expect(screen.getByText('+216OLD')).toBeInTheDocument()
  expect(screen.getByText('+216NEW')).toBeInTheDocument()
})

test('Historique button is hidden for agent', async () => {
  renderPage(fakeAgent)
  await screen.findByText('Imen Trabelsi')
  expect(screen.queryByText('Historique')).not.toBeInTheDocument()
})
