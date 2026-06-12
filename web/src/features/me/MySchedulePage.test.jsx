import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MySchedulePage from './MySchedulePage'
import { getMySchedule } from './api'

vi.mock('./api', () => ({
  getMySchedule: vi.fn(),
  getMyDashboard: vi.fn(),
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

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MySchedulePage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getMySchedule.mockReset()
})

function isoDateForDay(day, weekStart) {
  // weekStart is the Monday of the current week.
  const d = new Date(weekStart)
  d.setDate(d.getDate() + day)
  return d.toISOString().slice(0, 10)
}

function startOfThisWeek() {
  const d = new Date()
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

test('queries the backend with the current ISO week range and renders sessions', async () => {
  const monday = startOfThisWeek()
  getMySchedule.mockResolvedValue({
    data: [
      {
        id: 1,
        session_date: isoDateForDay(0, monday), // Monday
        start_time: '08:30',
        end_time: '10:00',
        room: 'A12',
        subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
        teacher: { id: 10, name: 'Anis Hamdi' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
      {
        id: 2,
        session_date: isoDateForDay(2, monday), // Wednesday
        start_time: '14:00',
        end_time: '15:30',
        room: 'B5',
        subject: { id: 2, name: 'POO', code: 'POO201' },
        teacher: { id: 11, name: 'Faten' },
        class_group: { id: 100, name: 'L1-INFO-A' },
      },
    ],
    meta: {},
  })

  renderPage()

  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('POO')).toBeInTheDocument()
  expect(screen.getByText('A12')).toBeInTheDocument()
  // Header shows the session count badge.
  expect(screen.getByText(/2 séances/i)).toBeInTheDocument()

  // The 7 day-of-week headers all rendered.
  expect(screen.getByText('Lundi')).toBeInTheDocument()
  expect(screen.getByText('Dimanche')).toBeInTheDocument()
})

test('clicking "Suivante" shifts the queried range by 7 days', async () => {
  getMySchedule.mockResolvedValue({ data: [], meta: {} })
  renderPage()

  // Wait for initial query to fire.
  await waitFor(() => expect(getMySchedule).toHaveBeenCalledTimes(1))
  const firstCall = getMySchedule.mock.calls[0][0]

  fireEvent.click(screen.getByRole('button', { name: /Suivante/i }))

  await waitFor(() => expect(getMySchedule).toHaveBeenCalledTimes(2))
  const secondCall = getMySchedule.mock.calls[1][0]

  // The new "from" should be exactly 7 days after the first one.
  const fromA = new Date(firstCall.from + 'T00:00:00Z')
  const fromB = new Date(secondCall.from + 'T00:00:00Z')
  const diffDays = Math.round((fromB - fromA) / (1000 * 60 * 60 * 24))
  expect(diffDays).toBe(7)
})

test('clicking "Précédente" shifts the queried range by -7 days', async () => {
  getMySchedule.mockResolvedValue({ data: [], meta: {} })
  renderPage()

  await waitFor(() => expect(getMySchedule).toHaveBeenCalledTimes(1))
  fireEvent.click(screen.getByRole('button', { name: /Précédente/i }))

  await waitFor(() => expect(getMySchedule).toHaveBeenCalledTimes(2))
  const firstFrom = new Date(getMySchedule.mock.calls[0][0].from + 'T00:00:00Z')
  const secondFrom = new Date(getMySchedule.mock.calls[1][0].from + 'T00:00:00Z')
  const diffDays = Math.round((secondFrom - firstFrom) / (1000 * 60 * 60 * 24))
  expect(diffDays).toBe(-7)
})

test('404 → no-student-record empty state', async () => {
  getMySchedule.mockRejectedValue({ response: { status: 404 } })
  renderPage()

  expect(await screen.findByText(/n'avez pas de dossier étudiant/i)).toBeInTheDocument()
})
