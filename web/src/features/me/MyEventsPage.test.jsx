import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyEventsPage from './MyEventsPage'
import { listMyEventRegistrations } from './api'
import { unregisterFromEvent } from '../events/api'

vi.mock('./api', () => ({
  listMyEventRegistrations: vi.fn(),
  // The other helpers in `me/api.js` aren't called here; mocking them is harmless.
  getMyStudent: vi.fn(),
  listMyEnrollments: vi.fn(),
  listMySessions: vi.fn(),
  getSessionAttendance: vi.fn(),
  bulkUpsertAttendance: vi.fn(),
  listMyAbsences: vi.fn(),
  uploadMyJustification: vi.fn(),
}))
vi.mock('../events/api', () => ({
  unregisterFromEvent: vi.fn(),
}))
vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))
vi.mock('../../ui/ConfirmDialog', () => ({
  useConfirm: () => async () => true,
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MyEventsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listMyEventRegistrations.mockReset()
  unregisterFromEvent.mockReset()
})

const FUTURE_ACTIVE = {
  id: 1,
  status: 'active',
  registered_at: '2026-04-01T10:00:00Z',
  cancelled_at: null,
  event: {
    id: 100,
    title: 'JPO 2099',
    description: 'Journée portes ouvertes.',
    location: 'Amphi A',
    starts_at: '2099-06-01T09:00:00Z',
    ends_at: '2099-06-01T17:00:00Z',
    cancelled_at: null,
  },
}

const PAST_ACTIVE = {
  id: 2,
  status: 'active',
  registered_at: '2025-01-01T10:00:00Z',
  cancelled_at: null,
  event: {
    id: 101,
    title: 'Conférence passée',
    description: 'Conf déjà tenue.',
    location: 'Amphi B',
    starts_at: '2025-02-01T09:00:00Z',
    ends_at: '2025-02-01T11:00:00Z',
    cancelled_at: null,
  },
}

const SELF_CANCELLED = {
  id: 3,
  status: 'cancelled',
  registered_at: '2026-03-01T10:00:00Z',
  cancelled_at: '2026-03-15T10:00:00Z',
  event: {
    id: 102,
    title: 'Soirée intégration',
    description: 'Annulée par moi.',
    location: 'Patio',
    starts_at: '2099-07-01T19:00:00Z',
    cancelled_at: null,
  },
}

const STAFF_CANCELLED = {
  id: 4,
  status: 'active',
  registered_at: '2026-04-10T10:00:00Z',
  cancelled_at: null,
  event: {
    id: 103,
    title: 'Tournoi sport',
    description: 'Annulé par staff.',
    location: 'Gymnase',
    starts_at: '2099-08-01T14:00:00Z',
    cancelled_at: '2026-05-02T12:00:00Z',
  },
}

test('renders state-aware badges for each registration type', async () => {
  listMyEventRegistrations.mockResolvedValue({
    data: [FUTURE_ACTIVE, PAST_ACTIVE, SELF_CANCELLED, STAFF_CANCELLED],
    meta: { current_page: 1, last_page: 1, total: 4, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('JPO 2099')).toBeInTheDocument()
  expect(screen.getByText('À venir')).toBeInTheDocument()
  expect(screen.getByText('Passé')).toBeInTheDocument()
  expect(screen.getByText('Désinscrit')).toBeInTheDocument()
  expect(screen.getByText('Événement annulé')).toBeInTheDocument()
})

test('unregister button only appears on future + active registrations', async () => {
  listMyEventRegistrations.mockResolvedValue({
    data: [FUTURE_ACTIVE, PAST_ACTIVE, SELF_CANCELLED, STAFF_CANCELLED],
    meta: { current_page: 1, last_page: 1, total: 4, per_page: 15 },
  })

  renderPage()

  await screen.findByText('JPO 2099')
  // Exactly one Désinscrire button — only on the JPO 2099 (future + active) row.
  const buttons = screen.getAllByRole('button', { name: /Se désinscrire/i })
  expect(buttons).toHaveLength(1)
})

test('clicking Se désinscrire calls unregisterFromEvent with the event id', async () => {
  listMyEventRegistrations.mockResolvedValue({
    data: [FUTURE_ACTIVE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })
  unregisterFromEvent.mockResolvedValue(undefined)

  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: /Se désinscrire/i }))

  await waitFor(() => expect(unregisterFromEvent).toHaveBeenCalledWith(100))
})

test('status filter "Annulées" calls API with status=cancelled', async () => {
  listMyEventRegistrations.mockResolvedValue({
    data: [SELF_CANCELLED],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()
  await screen.findByText('Soirée intégration')
  fireEvent.click(screen.getByRole('button', { name: /^Annulées$/i }))

  await waitFor(() => {
    const lastCall = listMyEventRegistrations.mock.calls.at(-1)?.[0]
    expect(lastCall?.status).toBe('cancelled')
  })
})

test('empty state encourages browsing /events', async () => {
  listMyEventRegistrations.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('Aucune inscription.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /événements à venir/i })).toHaveAttribute('href', '/events')
})

test('404 from API shows the no-student-record empty state', async () => {
  listMyEventRegistrations.mockRejectedValue({ response: { status: 404 } })

  renderPage()

  expect(await screen.findByText(/n'avez pas de dossier étudiant/i)).toBeInTheDocument()
})
