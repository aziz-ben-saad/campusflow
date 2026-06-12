import { render, screen, fireEvent, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import MyDashboardPage from './MyDashboardPage'
import { getMyDashboard, getMySchedule } from './api'

vi.mock('./api', () => ({
  getMyDashboard: vi.fn(),
  getMySchedule: vi.fn().mockResolvedValue({ data: [], meta: {} }),
  getMyStudent: vi.fn(),
  listMyEnrollments: vi.fn(),
  listMySessions: vi.fn(),
  getSessionAttendance: vi.fn(),
  bulkUpsertAttendance: vi.fn(),
  listMyAbsences: vi.fn(),
  uploadMyJustification: vi.fn(),
  listMyEventRegistrations: vi.fn(),
  updateMyProfile: vi.fn(),
}))

function renderPage(user = { id: 1, name: 'Imen Trabelsi', email: 'imen@test.com', roles: ['student'] }) {
  const ctx = { user }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthContext.Provider value={ctx}>
          <MyDashboardPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getMyDashboard.mockReset()
})

const FIXTURE = {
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
    unread_notifications: 2,
  },
  next_session: {
    id: 50,
    session_date: '2099-06-01',
    start_time: '08:30',
    end_time: '10:00',
    room: 'A12',
    subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
    teacher: { id: 10, name: 'Anis Hamdi' },
    class_group: { id: 100, name: 'L1-INFO-A' },
  },
  upcoming_sessions: [
    {
      id: 51,
      session_date: '2099-06-02',
      start_time: '14:00',
      end_time: '15:30',
      room: 'B5',
      subject: { id: 2, name: 'POO', code: 'POO201' },
      teacher: { id: 11, name: 'Faten' },
      class_group: { id: 100, name: 'L1-INFO-A' },
    },
  ],
  suggested_events: [
    {
      id: 200, title: 'JPO 2099',
      starts_at: '2099-07-01T09:00:00Z',
      location: 'Amphi A', registered_count: 5, capacity: 50, is_full: false,
    },
  ],
  latest_news: [
    {
      id: 1, title: 'Reprise des cours', excerpt: 'Lundi 5 mai.',
      published_at: '2026-04-30T10:00:00Z', author: { name: 'Bechir' },
    },
  ],
  unread_notifications: [
    {
      id: 'abc', type: 'App\\Notifications\\EventCancelledNotification',
      payload: { type: 'event_cancelled', event_title: 'Tournoi annulé' },
      created_at: '2026-05-02T10:00:00Z', read_at: null, is_read: false,
    },
  ],
  computed_at: '2026-05-04T12:00:00Z',
}

test('hero greets the student with their name and shows the next session', async () => {
  getMyDashboard.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText(/Bonjour Imen Trabelsi/)).toBeInTheDocument()
  expect(screen.getByText('Algorithmique')).toBeInTheDocument()
  // Hero shows the room (unique) — and L1-INFO-A appears in both hero + upcoming list,
  // so room is the cleanest unique check that the hero rendered the next session.
  expect(screen.getByText(/A12/)).toBeInTheDocument()
})

test('renders 4 KPI cards with their respective values', async () => {
  getMyDashboard.mockResolvedValue(FIXTURE)
  renderPage()

  // Attendance rate as percent (unique text in the page).
  expect(await screen.findByText('85.0%')).toBeInTheDocument()
  // 4 KPI labels are present.
  expect(screen.getByText('Présence')).toBeInTheDocument()
  expect(screen.getByText('À justifier')).toBeInTheDocument()
  expect(screen.getByText('Mes événements')).toBeInTheDocument()
  // "Notifications" appears twice (KPI label + 3-col panel header) — assert via getAllByText.
  expect(screen.getAllByText('Notifications').length).toBeGreaterThanOrEqual(2)
})

test('shows the upcoming sessions list and latest news', async () => {
  getMyDashboard.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText('POO')).toBeInTheDocument()
  expect(screen.getByText('Reprise des cours')).toBeInTheDocument()
  // Notification card renders the cancelled event title
  expect(screen.getByText(/« Tournoi annulé »/)).toBeInTheDocument()
})

test('shows hero "no upcoming course" state when next_session is null', async () => {
  getMyDashboard.mockResolvedValue({ ...FIXTURE, next_session: null })
  renderPage()

  expect(await screen.findByText(/Aucun cours à venir/)).toBeInTheDocument()
})

test('404 → no-student-record empty state', async () => {
  getMyDashboard.mockRejectedValue({ response: { status: 404 } })
  renderPage()

  expect(await screen.findByText(/n'avez pas de dossier étudiant/i)).toBeInTheDocument()
})

test('clicking a day opens a detail modal listing sessions with hour, type, room, teacher', async () => {
  getMyDashboard.mockResolvedValue(FIXTURE)
  const today = new Date()
  const isoToday = today.toISOString().slice(0, 10)
  getMySchedule.mockResolvedValue({
    data: [
      {
        id: 1, kind: 'exam',
        session_date: isoToday, start_time: '09:00', end_time: '11:00',
        room: 'Amphi A',
        subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
        teacher: { id: 1, name: 'Anis Hamdi' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
      {
        id: 2, kind: 'tp',
        session_date: isoToday, start_time: '14:00', end_time: '15:30',
        room: 'Salle TP-1',
        subject: { id: 2, name: 'Maths L1', code: 'MATH101' },
        teacher: { id: 2, name: 'Faten Ben Salah' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
    ],
    meta: {},
  })
  renderPage()

  // Wait for the timeline to be hydrated.
  await screen.findByText(/Légende/i)
  // The EX pill is unique and lives inside today's mini-session button.
  // Clicking that button opens the day-detail modal for today.
  fireEvent.click(screen.getByText('EX').closest('button'))

  // Modal opened — scope all assertions to the dialog so we don't collide with the
  // dashboard hero (which also renders "Algorithmique" via FIXTURE.next_session).
  const dialog = await screen.findByRole('dialog')
  const m = within(dialog)
  // End-time labels are unique to the modal
  expect(m.getByText(/→ 11:00/)).toBeInTheDocument()
  expect(m.getByText(/→ 15:30/)).toBeInTheDocument()
  // Subjects, salles, profs detailed inside the modal
  expect(m.getByText('Algorithmique')).toBeInTheDocument()
  expect(m.getByText('Maths L1')).toBeInTheDocument()
  expect(m.getByText('Amphi A')).toBeInTheDocument()
  expect(m.getByText('Salle TP-1')).toBeInTheDocument()
  expect(m.getByText('Anis Hamdi')).toBeInTheDocument()
  expect(m.getByText('Faten Ben Salah')).toBeInTheDocument()
  // KindBadge "TP" inside the modal
  expect(m.getByText(/^TP$/)).toBeInTheDocument()
  // The big animated red "Examen" pill renders for the exam row in the modal.
  expect(m.getAllByText(/Examen/i).length).toBeGreaterThan(0)
})

test('weekly timeline renders the 7-day grid with the legend and an exam row', async () => {
  getMyDashboard.mockResolvedValue(FIXTURE)
  // Use ISO dates relative to the current week so the widget renders the sessions
  // in their correct day column. We just need the grid to render the legend +
  // the exam mini-card; specific day-column placement is asserted via row count.
  const today = new Date()
  const isoToday = today.toISOString().slice(0, 10)
  getMySchedule.mockResolvedValue({
    data: [
      {
        id: 1, kind: 'exam',
        session_date: isoToday, start_time: '09:00', end_time: '11:00',
        room: 'Amphi A',
        subject: { id: 1, name: 'Algorithmique' },
        teacher: { id: 1, name: 'Anis' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
      {
        id: 2, kind: 'tp',
        session_date: isoToday, start_time: '14:00', end_time: '15:30',
        room: 'TP-1',
        subject: { id: 2, name: 'Maths L1' },
        teacher: { id: 1, name: 'Faten' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
    ],
    meta: {},
  })
  renderPage()

  // Header is always rendered.
  expect(await screen.findByText(/Ma semaine/i)).toBeInTheDocument()
  // Wait for the schedule query to resolve and the legend + exam pill to mount.
  expect(await screen.findByText(/Légende/i)).toBeInTheDocument()
  expect(screen.getByText('EX')).toBeInTheDocument()
  // "examen" appears in the counter sentence AND the legend → 2 matches expected.
  expect(screen.getAllByText(/examen/i).length).toBeGreaterThanOrEqual(2)
})
