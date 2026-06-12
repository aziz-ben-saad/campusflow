import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import EventDetailsPage from './EventDetailsPage'
import { getEvent, registerToEvent, unregisterFromEvent } from './api'

vi.mock('./api', () => ({
  getEvent: vi.fn(),
  registerToEvent: vi.fn(),
  unregisterFromEvent: vi.fn(),
  listEvents: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
  cancelEvent: vi.fn(),
}))
vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

function renderPage(user, eventId = 42) {
  const ctx = { user }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/events/${eventId}`]}>
        <AuthContext.Provider value={ctx}>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getEvent.mockReset()
  registerToEvent.mockReset()
  unregisterFromEvent.mockReset()
})

const FUTURE_EVENT = {
  id: 42,
  title: 'JPO 2099',
  description: 'Journée portes ouvertes — visites guidées et conférences.',
  location: 'Amphi A',
  starts_at: '2099-06-01T09:00:00Z',
  ends_at: '2099-06-01T17:00:00Z',
  cancelled_at: null,
  is_published: true,
  is_draft: false,
  is_cancelled: false,
  is_full: false,
  capacity: 50,
  registered_count: 12,
  my_registration_status: null,
  creator: { id: 1, name: 'Bechir' },
}

test('renders event header, description, capacity bar, and countdown', async () => {
  getEvent.mockResolvedValue(FUTURE_EVENT)
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  expect(await screen.findByText('JPO 2099')).toBeInTheDocument()
  expect(screen.getByText(/Journée portes ouvertes/)).toBeInTheDocument()
  // Location is rendered in both the hero and the meta card.
  expect(screen.getAllByText('Amphi A').length).toBeGreaterThan(0)
  expect(screen.getByText('12 / 50')).toBeInTheDocument()
  // Countdown labels rendered (specific values vary by clock).
  expect(screen.getByText(/jours/i)).toBeInTheDocument()
})

test('student not yet registered sees Inscrire CTA in the registration card', async () => {
  getEvent.mockResolvedValue(FUTURE_EVENT)
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  await screen.findByText('JPO 2099')
  expect(screen.getByText(/Mon inscription/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^S'inscrire$/i })).toBeInTheDocument()
})

test('student already registered sees Désinscrire CTA + Inscrit badge', async () => {
  getEvent.mockResolvedValue({ ...FUTURE_EVENT, my_registration_status: 'active', registered_count: 13 })
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  await screen.findByText('JPO 2099')
  expect(screen.getByText('Inscrit')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Se désinscrire/i })).toBeInTheDocument()
})

test('clicking Inscrire calls registerToEvent with the event id', async () => {
  getEvent.mockResolvedValue(FUTURE_EVENT)
  registerToEvent.mockResolvedValue({ id: 99 })
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  fireEvent.click(await screen.findByRole('button', { name: /^S'inscrire$/i }))

  await waitFor(() => expect(registerToEvent).toHaveBeenCalledWith(42))
})

test('full event disables register button and shows "Complet"', async () => {
  getEvent.mockResolvedValue({ ...FUTURE_EVENT, is_full: true, registered_count: 50 })
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  await screen.findByText('JPO 2099')
  const btn = screen.getByRole('button', { name: /^Complet$/i })
  expect(btn).toBeDisabled()
})

test('cancelled event hides the registration CTA card', async () => {
  getEvent.mockResolvedValue({ ...FUTURE_EVENT, is_cancelled: true, cancelled_at: '2026-05-04T10:00:00Z' })
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  await screen.findByText('JPO 2099')
  // Annulé badge present (top-right of header), but no "Mon inscription" card.
  expect(screen.getByText('Annulé')).toBeInTheDocument()
  expect(screen.queryByText(/Mon inscription/i)).not.toBeInTheDocument()
})

test('admin sees the staff management note (no register CTA)', async () => {
  getEvent.mockResolvedValue(FUTURE_EVENT)
  renderPage({ id: 1, name: 'A', email: 'a@a', roles: ['admin'] })

  await screen.findByText('JPO 2099')
  expect(screen.getByText(/Gestion staff/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^S'inscrire$/i })).not.toBeInTheDocument()
})

test('404 → friendly empty state with back link', async () => {
  getEvent.mockRejectedValue({ response: { status: 404 } })
  renderPage({ id: 1, name: 'S', email: 's@s', roles: ['student'] })

  expect(await screen.findByText(/introuvable/i)).toBeInTheDocument()
})
