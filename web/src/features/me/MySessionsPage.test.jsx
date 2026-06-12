import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import MySessionsPage from './MySessionsPage'
import { listMySessions } from './api'

vi.mock('./NewSessionModal', () => ({
  default: ({ open }) => (open ? <div role="dialog" aria-label="Nouvelle séance">MOCK_MODAL</div> : null),
}))

const SAMPLE_SESSION = {
  id: 1,
  session_date: '2026-05-15',
  start_time: '08:30',
  end_time: '10:00',
  room: 'Salle A12',
  subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
  class_group: { id: 10, name: 'L1-INFO-A' },
}

const FULL_RESPONSE = {
  data: [SAMPLE_SESSION],
  meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
}

vi.mock('./api', () => ({
  listMySessions: vi.fn(),
}))

beforeEach(() => {
  listMySessions.mockReset()
  listMySessions.mockResolvedValue(FULL_RESPONSE)
})

function renderWithQuery(ui, { user = { roles: ['teacher'], name: 'Prof' } } = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <MemoryRouter>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

test('renders the teacher session row with subject, group, slot and room', async () => {
  renderWithQuery(<MySessionsPage />)

  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('ALGO101')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText('15/05/2026')).toBeInTheDocument()
  expect(screen.getByText('08:30 – 10:00')).toBeInTheDocument()
  expect(screen.getByText('Salle A12')).toBeInTheDocument()
})

test('changing date filters refetches with from/to params and reset clears them', async () => {
  renderWithQuery(<MySessionsPage />)

  await screen.findByText('Algorithmique')
  expect(listMySessions).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 1, perPage: 15, from: undefined, to: undefined }),
  )

  fireEvent.change(screen.getByLabelText('Date de début'), { target: { value: '2026-05-01' } })
  fireEvent.change(screen.getByLabelText('Date de fin'), { target: { value: '2026-05-31' } })

  await waitFor(() => {
    expect(listMySessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: '2026-05-01', to: '2026-05-31' }),
    )
  })

  fireEvent.click(screen.getByRole('button', { name: /réinitialiser/i }))

  await waitFor(() => {
    expect(listMySessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: undefined, to: undefined }),
    )
  })
})

test('shows filter-specific empty message when no sessions match', async () => {
  listMySessions.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })

  renderWithQuery(<MySessionsPage />)

  fireEvent.change(await screen.findByLabelText('Date de début'), { target: { value: '2026-01-01' } })

  expect(await screen.findByText(/Aucune séance trouvée pour cette plage/i)).toBeInTheDocument()
})

test('teacher does not see Nouvelle séance button (admin-only since 2026-05-07)', async () => {
  renderWithQuery(<MySessionsPage />, { user: { roles: ['teacher'], name: 'Prof' } })
  await screen.findByText('Algorithmique')
  expect(screen.queryByRole('button', { name: /nouvelle séance/i })).not.toBeInTheDocument()
})

test('admin viewing /me/sessions does not see Nouvelle séance either', async () => {
  // Creation lives on the admin /course-sessions page, not the per-user surface.
  renderWithQuery(<MySessionsPage />, { user: { roles: ['admin'], name: 'Admin' } })
  await screen.findByText('Algorithmique')
  expect(screen.queryByRole('button', { name: /nouvelle séance/i })).not.toBeInTheDocument()
})
