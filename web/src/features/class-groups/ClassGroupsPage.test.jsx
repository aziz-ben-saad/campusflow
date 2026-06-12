import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import ClassGroupsPage from './ClassGroupsPage'

vi.mock('./ClassGroupStudentsModal', () => ({
  default: ({ classGroup, onClose }) => (
    <div role="dialog" aria-label={`Étudiants — ${classGroup.name}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))
vi.mock('./AssignClassHeadTeacherModal', () => ({
  default: ({ classGroup, onClose }) => (
    <div role="dialog" aria-label={`Titulaire — ${classGroup.name}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))
vi.mock('./AssignSubjectsToClassModal', () => ({
  default: ({ classGroup, onClose }) => (
    <div role="dialog" aria-label={`Matières — ${classGroup.name}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))
vi.mock('./ClassGroupDashboardModal', () => ({
  default: ({ classGroup, onClose }) => (
    <div role="dialog" aria-label={`Tableau — ${classGroup.name}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))

vi.mock('./api', () => ({
  listClassGroups: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1,
        name: 'L1-INFO-A',
        capacity: 25,
        department_id: 1,
        specialty_id: null,
        level_id: 1,
        academic_year_id: 1,
        head_teacher_id: 100,
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        specialty: null,
        level: { id: 1, name: 'L1' },
        academic_year: { id: 1, name: '2025-2026' },
        head_teacher: { id: 100, name: 'Anis Hamdi', email: 'anis@x' },
        subjects: [
          { id: 10, name: 'Algorithmique', code: 'ALGO101' },
          { id: 11, name: 'Mathématiques', code: 'MATH101' },
        ],
      },
      {
        id: 2,
        name: 'L2-INFO-GL-A',
        capacity: 25,
        department_id: 1,
        specialty_id: 1,
        level_id: 2,
        academic_year_id: 1,
        head_teacher_id: null,
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        specialty: { id: 1, name: 'Génie Logiciel', code: 'GL' },
        level: { id: 2, name: 'L2' },
        academic_year: { id: 1, name: '2025-2026' },
        head_teacher: null,
        subjects: [],
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createClassGroup: vi.fn().mockResolvedValue({}),
  updateClassGroup: vi.fn().mockResolvedValue({}),
  deleteClassGroup: vi.fn().mockResolvedValue(undefined),
  distributeClassGroups: vi.fn().mockResolvedValue({}),
  listClassGroupStudents: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, current_page: 1, last_page: 1, per_page: 15 } }),
  setClassGroupHeadTeacher: vi.fn().mockResolvedValue({}),
  syncClassGroupSubjects: vi.fn().mockResolvedValue({}),
}))

vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Informatique', code: 'INFO' }], meta: {} }),
}))
vi.mock('../specialties/api', () => ({
  listSpecialties: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))
vi.mock('../academic-years/api', () => ({
  listAcademicYears: vi.fn().mockResolvedValue({ data: [{ id: 1, name: '2025-2026' }], meta: {} }),
}))
vi.mock('../levels/api', () => ({
  listLevels: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'L1', rank: 1 }], meta: {} }),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeAgent = { id: 5, name: 'Agent', email: 'agent@test.com', roles: ['agent'] }
const fakeTeacher = { id: 7, name: 'Prof', email: 'prof@test.com', roles: ['teacher'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <ClassGroupsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders class groups with name, capacity, and dimensions', async () => {
  renderPage()
  expect(await screen.findByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText('L2-INFO-GL-A')).toBeInTheDocument()
  expect(screen.getAllByText(/25 places/)).toHaveLength(2)
  expect(screen.getByText(/Génie Logiciel/)).toBeInTheDocument()
})

test('shows the head teacher and subjects per class', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')
  expect(screen.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('ALGO101')).toBeInTheDocument()
  expect(screen.getByText('Aucun')).toBeInTheDocument()  // L2 has no head teacher
  expect(screen.getByText('Aucune')).toBeInTheDocument() // L2 has no subjects
})

test('admin sees + Nouveau, Tableau, Étudiants, Titulaire, Matières, Modifier, Supprimer', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')
  expect(screen.getByRole('button', { name: '+ Nouveau' })).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Tableau' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Étudiants' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Titulaire' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Matières' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Modifier' })).toHaveLength(2)
  expect(screen.getAllByRole('button', { name: 'Supprimer' })).toHaveLength(2)
})

test('agent and admin both see Tableau (admin/agent dashboard)', async () => {
  renderPage(fakeAgent)
  await screen.findByText('L1-INFO-A')
  expect(screen.getAllByRole('button', { name: 'Tableau' })).toHaveLength(2)
})

test('admin clicking Tableau opens the dashboard modal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')

  await user.click(screen.getAllByRole('button', { name: 'Tableau' })[0])
  expect(await screen.findByRole('dialog', { name: /Tableau — L1-INFO-A/i })).toBeInTheDocument()
})

test('agent sees only Étudiants — no Titulaire / Matières / create / edit / delete', async () => {
  renderPage(fakeAgent)
  await screen.findByText('L1-INFO-A')
  expect(screen.queryByRole('button', { name: '+ Nouveau' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Modifier' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Titulaire' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Matières' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: 'Étudiants' })).toHaveLength(2)
})

test('teacher sees no actions (read-only list)', async () => {
  renderPage(fakeTeacher)
  await screen.findByText('L1-INFO-A')
  expect(screen.queryByRole('button', { name: '+ Nouveau' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Étudiants' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Titulaire' })).not.toBeInTheDocument()
})

test('student sees no admin actions', async () => {
  renderPage(fakeStudent)
  await screen.findByText('L1-INFO-A')
  expect(screen.queryByRole('button', { name: '+ Nouveau' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Étudiants' })).not.toBeInTheDocument()
})

test('clicking Étudiants opens the students modal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAgent)
  await screen.findByText('L1-INFO-A')

  await user.click(screen.getAllByRole('button', { name: 'Étudiants' })[0])
  expect(await screen.findByRole('dialog', { name: /Étudiants — L1-INFO-A/i })).toBeInTheDocument()
})

test('admin clicking Titulaire opens the head-teacher modal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')

  await user.click(screen.getAllByRole('button', { name: 'Titulaire' })[0])
  expect(await screen.findByRole('dialog', { name: /Titulaire — L1-INFO-A/i })).toBeInTheDocument()
})

test('admin clicking Matières opens the subjects modal', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')

  await user.click(screen.getAllByRole('button', { name: 'Matières' })[0])
  expect(await screen.findByRole('dialog', { name: /Matières — L1-INFO-A/i })).toBeInTheDocument()
})

test('+ Nouveau opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('L1-INFO-A')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByLabelText(/^Nom du groupe/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Nom du groupe/)).not.toBeInTheDocument()
})
