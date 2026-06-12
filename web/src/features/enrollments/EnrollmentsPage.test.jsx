import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import EnrollmentsPage from './EnrollmentsPage'

vi.mock('./api', () => ({
  listEnrollments: vi.fn().mockResolvedValue({
    data: [
      {
        id: 100,
        status: 'enrolled',
        student_id: 1,
        academic_year_id: 1,
        department_id: 1,
        specialty_id: null,
        level_id: 1,
        class_group_id: null,
        student: {
          id: 1,
          student_number: 'ETU-20250001',
          user: { id: 10, name: 'Imen Trabelsi', email: 'imen.trabelsi@etu.test' },
        },
        academic_year: { id: 1, name: '2025-2026' },
        department: { id: 1, name: 'Informatique' },
        specialty: null,
        level: { id: 1, name: 'L1' },
        class_group: null,
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  }),
  createEnrollment: vi.fn().mockResolvedValue({}),
  updateEnrollment: vi.fn().mockResolvedValue({}),
  deleteEnrollment: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../students/api', () => ({
  listStudents: vi.fn().mockResolvedValue({ data: [], meta: {} }),
  createStudent: vi.fn().mockResolvedValue({ id: 99 }),
}))
vi.mock('../academic-years/api', () => ({
  listAcademicYears: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))
vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))
vi.mock('../specialties/api', () => ({
  listSpecialties: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))
vi.mock('../levels/api', () => ({
  listLevels: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))
vi.mock('../class-groups/api', () => ({
  listClassGroups: vi.fn().mockResolvedValue({ data: [], meta: {} }),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeStudent = { id: 2, name: 'Student', email: 's@test.com', roles: ['student'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <EnrollmentsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

test('renders the enrollment row with student, year, department, level', async () => {
  renderPage()
  expect(await screen.findByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('ETU-20250001')).toBeInTheDocument()
  expect(screen.getByText('2025-2026')).toBeInTheDocument()
  expect(screen.getByText('Informatique')).toBeInTheDocument()
  expect(screen.getByText('L1')).toBeInTheDocument()
  expect(screen.getByText(/tronc commun/i)).toBeInTheDocument()
  expect(screen.getByText(/non assigné/i)).toBeInTheDocument()
})

test('shows + Nouvelle inscription action for admin', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')
  expect(screen.getByText(/\+ Nouvelle inscription/i)).toBeInTheDocument()
  expect(screen.getByText('Modifier')).toBeInTheDocument()
})

test('hides management actions for student role', async () => {
  renderPage(fakeStudent)
  await screen.findByText('Imen Trabelsi')
  expect(screen.queryByText(/\+ Nouvelle inscription/i)).not.toBeInTheDocument()
  expect(screen.queryByText('Modifier')).not.toBeInTheDocument()
})

test('+ Nouvelle inscription opens form; Annuler closes it', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Imen Trabelsi')

  await user.click(screen.getByText(/\+ Nouvelle inscription/i))
  expect(await screen.findByLabelText(/^Étudiant/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Étudiant/)).not.toBeInTheDocument()
})
