import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyStatsPage from './MyStatsPage'
import { getMyAbsenceStats } from './api'

vi.mock('./api', () => ({
  getMyAbsenceStats: vi.fn(),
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
      <MyStatsPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getMyAbsenceStats.mockReset()
})

const FIXTURE_SUBJECT = {
  filters: { student_id: 1, from: null, to: null, breakdown: 'subject' },
  totals: {
    present: 17, absent: 3, late: 0, total_marks: 20,
    attendance_rate: 0.85, absence_rate: 0.15,
  },
  breakdown: [
    { key: 1, label: 'Algorithmique', present: 5, absent: 3, late: 0, total_marks: 8, attendance_rate: 0.625, absence_rate: 0.375 },
    { key: 2, label: 'POO', present: 12, absent: 0, late: 0, total_marks: 12, attendance_rate: 1.0, absence_rate: 0 },
  ],
  computed_at: '2026-05-04T10:00:00Z',
}

const FIXTURE_MONTH = {
  filters: { student_id: 1, from: null, to: null, breakdown: 'month' },
  totals: { present: 17, absent: 3, late: 0, total_marks: 20, attendance_rate: 0.85, absence_rate: 0.15 },
  breakdown: [
    { key: '2026-04', label: '2026-04', present: 8, absent: 1, late: 0, total_marks: 9, attendance_rate: 0.889, absence_rate: 0.111 },
    { key: '2026-05', label: '2026-05', present: 9, absent: 2, late: 0, total_marks: 11, attendance_rate: 0.818, absence_rate: 0.182 },
  ],
  computed_at: '2026-05-04T10:00:00Z',
}

test('renders KPI cards with attendance/absence rates', async () => {
  getMyAbsenceStats.mockResolvedValue(FIXTURE_SUBJECT)
  renderPage()

  expect(await screen.findByText('85.0%')).toBeInTheDocument()
  expect(screen.getByText('15.0%')).toBeInTheDocument()
  expect(screen.getByText('Taux de présence')).toBeInTheDocument()
})

test('subject breakdown table rendered with row labels and rates', async () => {
  getMyAbsenceStats.mockResolvedValue(FIXTURE_SUBJECT)
  renderPage()

  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('POO')).toBeInTheDocument()
  // 37.5% from Algo absence_rate, 0.0% from POO absence_rate.
  expect(screen.getByText('37.5%')).toBeInTheDocument()
})

test('switching to month breakdown shows the trend bars with month labels', async () => {
  getMyAbsenceStats.mockResolvedValueOnce(FIXTURE_SUBJECT).mockResolvedValueOnce(FIXTURE_MONTH)
  renderPage()
  await screen.findByText('Algorithmique')

  // Find the breakdown Select and switch to month.
  const selects = screen.getAllByRole('combobox')
  const breakdownSelect = selects[selects.length - 1]
  fireEvent.change(breakdownSelect, { target: { value: 'month' } })

  await waitFor(() => expect(getMyAbsenceStats).toHaveBeenCalledTimes(2))
  // Wait for the new payload to render — month labels are localized (Avril 2026).
  expect(await screen.findByText(/Avril 2026/i)).toBeInTheDocument()
  expect(screen.getByText(/Mai 2026/i)).toBeInTheDocument()
})

test('changing date filters re-queries the API', async () => {
  getMyAbsenceStats.mockResolvedValue(FIXTURE_SUBJECT)
  renderPage()
  await screen.findByText('Algorithmique')

  // The first 2 inputs of type=date are the from/to filters.
  const dateInputs = document.querySelectorAll('input[type="date"]')
  fireEvent.change(dateInputs[0], { target: { value: '2026-04-01' } })

  await waitFor(() => {
    const lastCall = getMyAbsenceStats.mock.calls.at(-1)?.[0]
    expect(lastCall?.from).toBe('2026-04-01')
  })
})

test('404 → no-student-record empty state', async () => {
  getMyAbsenceStats.mockRejectedValue({ response: { status: 404 } })
  renderPage()

  expect(await screen.findByText(/n'avez pas de dossier étudiant/i)).toBeInTheDocument()
})
