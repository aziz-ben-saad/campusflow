import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyDossierPage from './MyDossierPage'

vi.mock('./api', () => ({
  getMyStudent: vi.fn().mockResolvedValue({
    id: 1,
    student_number: 'ETU-20250001',
    birth_date: '2005-01-15',
    birth_place: 'Tunis',
    gender: 'F',
    phone: '+21698765432',
    user: { id: 10, name: 'Imen Trabelsi', email: 'imen.trabelsi@etu.test' },
  }),
  listMyEnrollments: vi.fn().mockResolvedValue({
    data: [
      {
        id: 100,
        status: 'enrolled',
        academic_year: { id: 1, name: '2025-2026' },
        department: { id: 1, name: 'Informatique', code: 'INFO' },
        specialty: null,
        class_group: { id: 5, name: 'L1-INFO-A' },
        level: { id: 1, name: 'L1' },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 50 },
  }),
  getMySchedule: vi.fn().mockResolvedValue({
    data: [
      {
        id: 1, kind: 'course',
        session_date: '2026-05-04', start_time: '08:30', end_time: '10:00',
        room: 'A12',
        subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
        teacher: { id: 50, name: 'Anis Hamdi' },
        class_group: { id: 5, name: 'L1-INFO-A' },
      },
      {
        id: 2, kind: 'td',
        session_date: '2026-05-04', start_time: '10:15', end_time: '11:45',
        room: 'B05',
        subject: { id: 2, name: 'Mathématiques L1', code: 'MATH101' },
        teacher: { id: 51, name: 'Faten Ben Salah' },
        class_group: { id: 5, name: 'L1-INFO-A' },
      },
    ],
    meta: {},
  }),
  getMyDashboard: vi.fn().mockResolvedValue({
    student: { id: 1, name: 'Imen Trabelsi', student_number: 'ETU-20250001' },
    kpis: {
      attendance_rate: 0.85,
      absent_count: 3,
      present_count: 17,
      late_count: 0,
      total_marks: 20,
      pending_justifications: 1,
      absences_without_justification: 2,
      upcoming_registered_events: 1,
      unread_notifications: 0,
    },
    next_session: null,
    upcoming_sessions: [],
    suggested_events: [],
    latest_news: [],
    unread_notifications: [],
  }),
  listMyEventRegistrations: vi.fn().mockResolvedValue({
    data: [
      {
        id: 7,
        status: 'active',
        event: {
          id: 200,
          title: 'JPO 2026',
          starts_at: '2099-07-01T09:00:00Z',
          location: 'Amphi A',
          cancelled_at: null,
        },
      },
    ],
    meta: {},
  }),
  // Other api fns referenced by the module surface — keep mocked so imports don't blow up.
  bulkUpsertAttendance: vi.fn(),
  deleteMyJustification: vi.fn(),
  getSessionAttendance: vi.fn(),
  getMyAbsenceStats: vi.fn(),
  listMyAbsences: vi.fn(),
  listMySessions: vi.fn(),
  updateMyProfile: vi.fn(),
  uploadMyJustification: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MyDossierPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('hero shows student identity (name, email, student number, birth date, gender, phone)', async () => {
  renderPage()

  expect(await screen.findByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('imen.trabelsi@etu.test')).toBeInTheDocument()
  expect(screen.getByText('ETU-20250001')).toBeInTheDocument()
  expect(screen.getByText('15/01/2005')).toBeInTheDocument()
  expect(screen.getByText('Féminin')).toBeInTheDocument()
  expect(screen.getByText('+21698765432')).toBeInTheDocument()
})

test('parcours section highlights the current academic year with department/level/group', async () => {
  renderPage()

  // Wait for enrollment data
  expect(await screen.findByText('2025-2026')).toBeInTheDocument()
  expect(screen.getByText('Informatique')).toBeInTheDocument()
  expect(screen.getByText('L1')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText(/tronc commun/i)).toBeInTheDocument()
})

test('subjects section lists distinct subjects with their teachers and weekly session count', async () => {
  renderPage()

  // Wait for the subjects section header.
  expect(await screen.findByText(/Mes matières et enseignants/i)).toBeInTheDocument()
  // The subject names appear in both the subjects-section AND the schedule mini-grid
  // (truncated copy). Use getAllByText since both surface the same data.
  expect((await screen.findAllByText('Algorithmique')).length).toBeGreaterThan(0)
  expect(screen.getAllByText('Mathématiques L1').length).toBeGreaterThan(0)
  // Their teachers (only rendered in the subjects section)
  expect(screen.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('Faten Ben Salah')).toBeInTheDocument()
  // Per-subject session count badge
  expect(screen.getAllByText(/1 séance\/sem/i).length).toBeGreaterThan(0)
})

test('absences section shows the global attendance rate and counters', async () => {
  renderPage()

  // 85.0% attendance rate (unique on the page)
  expect(await screen.findByText('85.0%')).toBeInTheDocument()
  // 4 KPI labels
  expect(screen.getByText('Présences')).toBeInTheDocument()
  expect(screen.getByText('Retards')).toBeInTheDocument()
  expect(screen.getByText('Absences')).toBeInTheDocument()
  expect(screen.getByText('À justifier')).toBeInTheDocument()
})

test('events section shows the upcoming registered event title and location', async () => {
  renderPage()

  expect(await screen.findByText('JPO 2026')).toBeInTheDocument()
  expect(screen.getByText('Amphi A')).toBeInTheDocument()
})

test('grades section renders a "bientôt disponible" placeholder', async () => {
  renderPage()

  expect(await screen.findByText(/Mes notes et résultats/i)).toBeInTheDocument()
  expect(screen.getByText(/bientôt disponible/i)).toBeInTheDocument()
})
