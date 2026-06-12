import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import AttendancePage from './AttendancePage'
import { getSessionAttendance, bulkUpsertAttendance } from './api'

vi.mock('./api', () => ({
  getSessionAttendance: vi.fn(),
  bulkUpsertAttendance: vi.fn(),
}))

const ROSTER_RESPONSE = {
  session: {
    id: 42,
    session_date: '2026-05-15',
    start_time: '08:30',
    end_time: '10:00',
    room: 'A12',
    subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
    class_group: { id: 10, name: 'L1-INFO-A' },
  },
  roster: [
    {
      student: { id: 100, student_number: 'ETU-20250001', user: { id: 200, name: 'Imen Trabelsi' } },
      absence: null,
    },
    {
      student: { id: 101, student_number: 'ETU-20250002', user: { id: 201, name: 'Yassine Ben Ali' } },
      absence: { id: 999, student_id: 101, course_session_id: 42, status: 'absent' },
    },
  ],
}

function renderRouted() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/me/sessions/42/attendance']}>
        <Routes>
          <Route path="/me/sessions/:sessionId/attendance" element={<AttendancePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getSessionAttendance.mockReset()
  bulkUpsertAttendance.mockReset()
})

test('renders the roster and submits all statuses on save', async () => {
  getSessionAttendance.mockResolvedValueOnce(ROSTER_RESPONSE)
  bulkUpsertAttendance.mockResolvedValueOnce([])

  renderRouted()

  expect(await screen.findByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('Yassine Ben Ali')).toBeInTheDocument()
  // Subject + group context shows up.
  expect(screen.getByText(/Algorithmique/)).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()

  // Wait for the summary counts to reflect hydration: 1 present + 1 absent on a 2-student
  // roster → 50.0% attendance rate (rendered uniquely in the hero stats card).
  expect(await screen.findByText('50.0')).toBeInTheDocument()
  // Counter labels visible (twice: card label + StatusPicker buttons).
  expect(screen.getAllByText(/Présents/i).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/Absents/i).length).toBeGreaterThan(0)

  // Click "Enregistrer" — should call bulkUpsertAttendance with both students.
  fireEvent.click(screen.getByRole('button', { name: /enregistrer/i }))

  await waitFor(() => expect(bulkUpsertAttendance).toHaveBeenCalledTimes(1))
  const [sessionId, payload] = bulkUpsertAttendance.mock.calls[0]
  expect(sessionId).toBe('42')
  expect(payload).toEqual(
    expect.arrayContaining([
      { student_id: 100, status: 'present' }, // default for Imen (no prior absence)
      { student_id: 101, status: 'absent' }, // hydrated from server
    ]),
  )
})

test('shows justification status badge when an absence has one', async () => {
  getSessionAttendance.mockResolvedValueOnce({
    ...ROSTER_RESPONSE,
    roster: [
      {
        student: { id: 101, student_number: 'ETU-20250002', user: { id: 201, name: 'Yassine Ben Ali' } },
        absence: {
          id: 999,
          student_id: 101,
          course_session_id: 42,
          status: 'absent',
          justification: { id: 7, status: 'approved', reason: 'Certificat médical' },
        },
      },
      {
        student: { id: 102, student_number: 'ETU-20250003', user: { id: 202, name: 'Sami Brahim' } },
        absence: {
          id: 1000,
          student_id: 102,
          course_session_id: 42,
          status: 'absent',
          justification: { id: 8, status: 'pending', reason: '' },
        },
      },
    ],
  })

  renderRouted()

  expect(await screen.findByText('Justifié')).toBeInTheDocument()
  expect(screen.getByText('Justification en attente')).toBeInTheDocument()
})
