import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import CourseSessionsPage from './CourseSessionsPage'
import {
  listCourseSessions, createCourseSession, deleteCourseSession,
} from './api'

vi.mock('./api', () => ({
  listCourseSessions: vi.fn(),
  createCourseSession: vi.fn(),
  updateCourseSession: vi.fn(),
  deleteCourseSession: vi.fn(),
}))

vi.mock('../subjects/api', () => ({
  listSubjects: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'Algorithmique', code: 'ALGO101' }],
    meta: { total: 1 },
  }),
}))

vi.mock('../teachers/api', () => ({
  listTeachers: vi.fn().mockResolvedValue({
    data: [{ id: 7, name: 'Anis Hamdi', email: 'anis@x' }],
    meta: { total: 1 },
  }),
}))

vi.mock('../class-groups/api', () => ({
  listClassGroups: vi.fn().mockResolvedValue({
    data: [{ id: 3, name: 'L1-INFO-A' }],
    meta: { total: 1 },
  }),
}))

vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

vi.mock('../../ui/ConfirmDialog', () => ({
  useConfirm: () => () => Promise.resolve(true),
}))

vi.mock('./DuplicateWeekModal', () => ({
  default: ({ onClose }) => (
    <div role="dialog" aria-label="Dupliquer une semaine">
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))

vi.mock('./SessionAuditLogModal', () => ({
  default: ({ session, onClose }) => (
    <div role="dialog" aria-label={`Historique — séance ${session.id}`}>
      <button onClick={onClose}>close-mock</button>
    </div>
  ),
}))

const SESSION_FIXTURE = {
  id: 1,
  session_date: '2026-05-15',
  start_time: '08:30',
  end_time: '10:00',
  room: 'Salle A12',
  kind: 'course',
  subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
  teacher: { id: 7, name: 'Anis Hamdi', email: 'anis@x' },
  class_group: { id: 3, name: 'L1-INFO-A' },
}

function renderPage(roles = ['admin']) {
  listCourseSessions.mockResolvedValue({
    data: [SESSION_FIXTURE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 50 },
  })
  const ctx = {
    user: { id: 1, name: 'Bechir', email: 'b@x', roles },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    isLoggingIn: false,
    loginError: null,
    logout: vi.fn(),
    isLoggingOut: false,
  }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={ctx}>
        <CourseSessionsPage />
      </AuthContext.Provider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

test('renders course sessions with subject, teacher, group, room and kind', async () => {
  renderPage(['student'])
  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('ALGO101')).toBeInTheDocument()
  expect(screen.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText('Salle A12')).toBeInTheDocument()
  expect(screen.getByText('15/05/2026')).toBeInTheDocument()
  expect(screen.getByText('08:30 – 10:00')).toBeInTheDocument()
  expect(screen.getByText('Cours')).toBeInTheDocument()
})

test('non-staff (student) does not see the new-session button or row actions', async () => {
  renderPage(['student'])
  await screen.findByText('Algorithmique')
  expect(screen.queryByRole('button', { name: /Nouvelle séance/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Modifier la séance/i })).not.toBeInTheDocument()
})

test('admin sees the new-session button, the duplicate-week button and row actions', async () => {
  renderPage(['admin'])
  await screen.findByText('Algorithmique')
  expect(screen.getByRole('button', { name: /Nouvelle séance/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Dupliquer une semaine/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Modifier la séance/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Supprimer la séance/i })).toBeInTheDocument()
})

test('agent (non-admin staff) does NOT see write buttons (read-only since 2026-05-07)', async () => {
  renderPage(['agent'])
  await screen.findByText('Algorithmique')
  expect(screen.queryByRole('button', { name: /Nouvelle séance/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Dupliquer une semaine/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Modifier la séance/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Supprimer la séance/i })).not.toBeInTheDocument()
})

test('teacher (non-admin) does NOT see write buttons (read-only since 2026-05-07)', async () => {
  renderPage(['teacher'])
  await screen.findByText('Algorithmique')
  expect(screen.queryByRole('button', { name: /Nouvelle séance/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Dupliquer une semaine/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Modifier la séance/i })).not.toBeInTheDocument()
})

test('admin clicking Dupliquer une semaine opens the modal', async () => {
  renderPage(['admin'])
  await screen.findByText('Algorithmique')
  fireEvent.click(screen.getByRole('button', { name: /Dupliquer une semaine/i }))
  expect(await screen.findByRole('dialog', { name: /Dupliquer une semaine/i })).toBeInTheDocument()
})

test('staff can open the new-session modal and the form has a Type select with kind options', async () => {
  renderPage(['admin'])
  await screen.findByText('Algorithmique')

  fireEvent.click(screen.getByRole('button', { name: /Nouvelle séance/i }))

  // Modal opens with the form: Type select shows the FR labels.
  expect(await screen.findByRole('heading', { name: /Nouvelle séance/i })).toBeInTheDocument()
  // Select Type defaults to "Cours" — the option label "Cours" is in the Type <select>.
  expect(screen.getByRole('option', { name: /^Cours$/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /^Examen$/ })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: /TD \(travaux dirigés\)/ })).toBeInTheDocument()
})

test('submitting the new-session form calls createCourseSession with the chosen kind=exam', async () => {
  createCourseSession.mockResolvedValue({ id: 99 })
  renderPage(['admin'])
  await screen.findByText('Algorithmique')

  fireEvent.click(screen.getByRole('button', { name: /Nouvelle séance/i }))
  await screen.findByRole('heading', { name: /Nouvelle séance/i })

  // Wait for the dependent useQuery options to be rendered before interacting
  // (selects are disabled while loading, so changes wouldn't stick).
  await screen.findByRole('option', { name: /ALGO101/ })
  await screen.findByRole('option', { name: /Anis Hamdi/ })
  await screen.findByRole('option', { name: /^L1-INFO-A$/ })

  const [subjectSelect, kindSelect, teacherSelect, groupSelect] = screen.getAllByRole('combobox')
  fireEvent.change(subjectSelect, { target: { value: '1' } })
  fireEvent.change(kindSelect, { target: { value: 'exam' } })
  fireEvent.change(teacherSelect, { target: { value: '7' } })
  fireEvent.change(groupSelect, { target: { value: '3' } })

  fireEvent.change(screen.getByLabelText(/^Date/i), { target: { value: '2026-06-20' } })
  fireEvent.change(screen.getByLabelText(/^Début/i), { target: { value: '09:00' } })
  fireEvent.change(screen.getByLabelText(/^Fin/i), { target: { value: '11:00' } })

  fireEvent.click(screen.getByRole('button', { name: /^Créer$/i }))

  await waitFor(() => expect(createCourseSession).toHaveBeenCalledTimes(1))
  expect(createCourseSession).toHaveBeenCalledWith(expect.objectContaining({
    subject_id: 1,
    teacher_id: 7,
    class_group_id: 3,
    kind: 'exam',
    session_date: '2026-06-20',
    start_time: '09:00',
    end_time: '11:00',
  }))
})

test('clicking the Trash button calls deleteCourseSession with the session id', async () => {
  deleteCourseSession.mockResolvedValue(undefined)
  renderPage(['admin'])
  await screen.findByText('Algorithmique')

  fireEvent.click(screen.getByRole('button', { name: /Supprimer la séance/i }))

  await waitFor(() => expect(deleteCourseSession).toHaveBeenCalledTimes(1))
  expect(deleteCourseSession).toHaveBeenCalledWith(1)
})
