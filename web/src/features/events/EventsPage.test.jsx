import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import EventsPage from './EventsPage'
import {
  listEvents, createEvent, registerToEvent, unregisterFromEvent,
} from './api'

vi.mock('./api', () => ({
  listEvents: vi.fn(),
  getEvent: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  cancelEvent: vi.fn(),
  registerToEvent: vi.fn(),
  unregisterFromEvent: vi.fn(),
}))

vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

vi.mock('../../ui/ConfirmDialog', () => ({
  useConfirm: () => async () => true,
}))

function renderPage(user) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthContext.Provider value={{ user }}>
          <EventsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  Object.values({ listEvents, createEvent, registerToEvent, unregisterFromEvent }).forEach((fn) => fn.mockReset())
})

const PUBLISHED_EVENT = {
  id: 1,
  title: 'JPO 2026',
  description: 'Journée portes ouvertes.',
  location: 'Amphi A',
  starts_at: '2099-06-01T09:00:00Z',
  ends_at: '2099-06-01T17:00:00Z',
  capacity: 50,
  registered_count: 5,
  is_published: true,
  is_draft: false,
  is_cancelled: false,
  is_full: false,
  my_registration_status: null,
  cancelled_at: null,
  published_at: '2026-04-01T10:00:00Z',
  created_by: 1,
}

test('student sees register button for published event with available slots', async () => {
  listEvents.mockResolvedValue({
    data: [PUBLISHED_EVENT],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })

  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  expect(await screen.findByText('JPO 2026')).toBeInTheDocument()
  expect(screen.getByText('Amphi A')).toBeInTheDocument()
  expect(screen.getByText(/5 \/ 50/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^S'inscrire$/i })).toBeInTheDocument()
  // Staff actions hidden.
  expect(screen.queryByRole('button', { name: /Nouvel événement/i })).not.toBeInTheDocument()
})

test('student already registered sees Inscrit badge and Désinscrire button', async () => {
  listEvents.mockResolvedValue({
    data: [{ ...PUBLISHED_EVENT, my_registration_status: 'active', registered_count: 6 }],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })

  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  expect(await screen.findByText('Inscrit')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Se désinscrire/i })).toBeInTheDocument()
})

test('student clicks Inscrire calls registerToEvent', async () => {
  listEvents.mockResolvedValue({
    data: [PUBLISHED_EVENT],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })
  registerToEvent.mockResolvedValue({ id: 99 })

  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  fireEvent.click(await screen.findByRole('button', { name: /^S'inscrire$/i }))
  await waitFor(() => expect(registerToEvent).toHaveBeenCalledWith(1))
})

test('student sees Complet badge and disabled button when event is full', async () => {
  listEvents.mockResolvedValue({
    data: [{ ...PUBLISHED_EVENT, registered_count: 50, is_full: true }],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })

  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  // Both the badge (span) and the disabled button render "Complet" — assert via the button role specifically.
  const btn = await screen.findByRole('button', { name: /^Complet$/i })
  expect(btn).toBeDisabled()
})

test('admin sees Nouvel événement + per-card Edit/Cancel/Delete buttons', async () => {
  listEvents.mockResolvedValue({
    data: [PUBLISHED_EVENT],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })

  renderPage({ id: 1, name: 'A', email: 'a@a', roles: ['admin'] })

  await screen.findByText('JPO 2026')
  expect(screen.getByRole('button', { name: /Nouvel événement/i })).toBeInTheDocument()
  expect(screen.getByLabelText('Modifier JPO 2026')).toBeInTheDocument()
  expect(screen.getByLabelText('Annuler JPO 2026')).toBeInTheDocument()
  expect(screen.getByLabelText('Supprimer JPO 2026')).toBeInTheDocument()
})

test('cancelled event shows Annulé badge and hides student register button', async () => {
  listEvents.mockResolvedValue({
    data: [{ ...PUBLISHED_EVENT, is_cancelled: true, cancelled_at: '2026-05-02T12:00:00Z' }],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
  })

  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  expect(await screen.findByText('Annulé')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^S'inscrire$/i })).not.toBeInTheDocument()
})
