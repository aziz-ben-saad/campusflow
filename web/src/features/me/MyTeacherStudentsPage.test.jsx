import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyTeacherStudentsPage from './MyTeacherStudentsPage'
import { listMyTeacherStudents, getMyTeacher } from './teacherApi'

vi.mock('./teacherApi', () => ({
  listMyTeacherStudents: vi.fn(),
  getMyTeacher: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MyTeacherStudentsPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listMyTeacherStudents.mockReset()
  getMyTeacher.mockReset()
})

const STUDENTS = {
  data: [
    { id: 1, student_number: 'S001', cin: '12345678', user: { id: 100, name: 'Alpha', email: 'a@x' } },
    { id: 2, student_number: 'S002', cin: null, user: { id: 101, name: 'Beta', email: 'b@x' } },
  ],
  meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
}

const DOSSIER = {
  user: { id: 7, name: 'Prof', email: 'p@x' },
  subjects: [],
  head_of_classes: [],
  head_of_specialties: [],
  teaching_in_classes: [
    { id: 300, name: 'L1-INFO-A' },
    { id: 301, name: 'L2-INFO-B' },
  ],
  stats: {},
  next_sessions: [],
}

test('renders students with their student number, name and email', async () => {
  listMyTeacherStudents.mockResolvedValue(STUDENTS)
  getMyTeacher.mockResolvedValue(DOSSIER)

  renderPage()

  expect(await screen.findByText('Alpha')).toBeInTheDocument()
  expect(screen.getByText('Beta')).toBeInTheDocument()
  expect(screen.getByText(/S001/)).toBeInTheDocument()
  // Total badge.
  expect(screen.getByText(/2 étudiants/)).toBeInTheDocument()
})

test('selecting a class filter calls the API with class_group_id', async () => {
  listMyTeacherStudents.mockResolvedValue(STUDENTS)
  getMyTeacher.mockResolvedValue(DOSSIER)

  renderPage()
  await screen.findByText('Alpha')

  fireEvent.change(screen.getByLabelText(/Classe/i), { target: { value: '300' } })

  await waitFor(() => {
    const call = listMyTeacherStudents.mock.calls.find((c) => c[0]?.classGroupId === 300)
    expect(call).toBeTruthy()
  })
})

test('empty list shows the "Aucun étudiant." state', async () => {
  listMyTeacherStudents.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })
  getMyTeacher.mockResolvedValue(DOSSIER)

  renderPage()

  expect(await screen.findByText(/Aucun étudiant\./)).toBeInTheDocument()
})
