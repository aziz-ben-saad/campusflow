import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import SpecialtiesPage from './SpecialtiesPage'

vi.mock('./api', () => ({
  listSpecialties: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        name: 'Génie Logiciel',
        code: 'GL',
        department_id: 1,
        head_teacher_id: 100,
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        head_teacher: { id: 100, name: 'Anis Hamdi', email: 'anis@x' },
      },
      {
        id: 2,
        name: 'Hydraulique',
        code: 'GC-HYD',
        department_id: 2,
        head_teacher_id: null,
        department: { id: 2, name: 'Génie Civil', code: 'GC' },
        head_teacher: null,
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createSpecialty: vi.fn().mockResolvedValue({}),
  updateSpecialty: vi.fn().mockResolvedValue({}),
  deleteSpecialty: vi.fn().mockResolvedValue(undefined),
  setSpecialtyHeadTeacher: vi.fn().mockResolvedValue({}),
}))

vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'Informatique', code: 'INFO' }],
    meta: {},
  }),
}))

vi.mock('./AssignHeadTeacherModal', () => ({
  default: ({ specialty, onClose }) => (
    <div role="dialog" aria-label={`Responsable — ${specialty.name}`}>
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
        <SpecialtiesPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders specialties with their department names', async () => {
  renderPage()
  expect(await screen.findByText('Génie Logiciel')).toBeInTheDocument()
  expect(screen.getByText('Hydraulique')).toBeInTheDocument()
  expect(screen.getByText(/Informatique/)).toBeInTheDocument()
  expect(screen.getByText(/Génie Civil/)).toBeInTheDocument()
})

test('shows the head teacher when assigned, "Non affecté" otherwise', async () => {
  renderPage()
  await screen.findByText('Génie Logiciel')
  expect(screen.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('Non affecté')).toBeInTheDocument()
})

test('shows admin action buttons for admin user', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Génie Logiciel')
  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  expect(screen.getAllByText('Modifier')).toHaveLength(2)
  expect(screen.getAllByText('Affecter enseignant')).toHaveLength(2)
})

test('hides admin actions for non-admin user', async () => {
  renderPage(fakeStudent)
  await screen.findByText('Génie Logiciel')
  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
  expect(screen.queryByText('Affecter enseignant')).not.toBeInTheDocument()
})

test('clicking Affecter enseignant opens the AssignHeadTeacherModal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Génie Logiciel')

  await user.click(screen.getAllByText('Affecter enseignant')[0])
  expect(await screen.findByRole('dialog', { name: /Responsable — Génie Logiciel/i })).toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Génie Logiciel')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByPlaceholderText('Nom')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByPlaceholderText('Nom')).not.toBeInTheDocument()
})
