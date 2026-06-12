import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import SubjectsPage from './SubjectsPage'

vi.mock('./api', () => ({
  listSubjects: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        name: 'Algorithmique',
        code: 'ALGO101',
        description: null,
        department_id: 1,
        level_id: 1,
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        level: { id: 1, name: 'L1', rank: 1 },
        teachers: [
          { id: 100, name: 'Anis Hamdi', email: 'anis@x' },
          { id: 101, name: 'Sami B.', email: 'sami@x' },
        ],
      },
      {
        id: 2,
        name: 'Bases de données',
        code: 'BD201',
        description: null,
        department_id: 1,
        level_id: 2,
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        level: { id: 2, name: 'L2', rank: 2 },
        teachers: [],
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createSubject: vi.fn().mockResolvedValue({}),
  updateSubject: vi.fn().mockResolvedValue({}),
  deleteSubject: vi.fn().mockResolvedValue(undefined),
  syncSubjectTeachers: vi.fn().mockResolvedValue({}),
}))

vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Informatique', code: 'INFO' }], meta: {} }),
}))
vi.mock('../levels/api', () => ({
  listLevels: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'L1', rank: 1 }], meta: {} }),
}))

vi.mock('./AssignTeachersModal', () => ({
  default: ({ subject, onClose }) => (
    <div role="dialog" aria-label={`Affecter — ${subject.name}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <SubjectsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders subjects with code, department, and level', async () => {
  renderPage()
  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('Bases de données')).toBeInTheDocument()
  expect(screen.getByText('ALGO101')).toBeInTheDocument()
})

test('shows the assigned teachers as badges', async () => {
  renderPage()
  await screen.findByText('Algorithmique')
  expect(screen.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('Sami B.')).toBeInTheDocument()
})

test('shows "Non affectés" when a subject has no teachers', async () => {
  renderPage()
  await screen.findByText('Bases de données')
  expect(screen.getByText('Non affectés')).toBeInTheDocument()
})

test('shows admin actions for admin user', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Algorithmique')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(2)
  expect(screen.getAllByText('Affecter')).toHaveLength(2)
})

test('hides admin actions for non-admin user', async () => {
  renderPage(fakeStudent)
  await screen.findByText('Algorithmique')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
  expect(screen.queryByText('Affecter')).not.toBeInTheDocument()
})

test('clicking Affecter opens the AssignTeachersModal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Algorithmique')

  await user.click(screen.getAllByText('Affecter')[0])
  expect(await screen.findByRole('dialog', { name: /Affecter — Algorithmique/i })).toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Algorithmique')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByPlaceholderText('Nom de la matière')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByPlaceholderText('Nom de la matière')).not.toBeInTheDocument()
})
