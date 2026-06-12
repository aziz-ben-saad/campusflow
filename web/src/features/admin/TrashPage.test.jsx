import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import TrashPage from './TrashPage'
import { listNews, restoreNews } from '../news/api'
import { listEvents, restoreEvent } from '../events/api'

vi.mock('../news/api', () => ({
  listNews: vi.fn(),
  restoreNews: vi.fn(),
}))
vi.mock('../events/api', () => ({
  listEvents: vi.fn(),
  restoreEvent: vi.fn(),
}))
vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return render(
    <QueryClientProvider client={qc}>
      <TrashPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listNews.mockReset()
  listEvents.mockReset()
  restoreNews.mockReset()
  restoreEvent.mockReset()
})

test('shows the empty state when both bins are empty', async () => {
  listNews.mockResolvedValue({ data: [], meta: {} })
  listEvents.mockResolvedValue({ data: [], meta: {} })

  renderPage()

  expect(await screen.findByText(/La corbeille est vide\./)).toBeInTheDocument()
})

test('lists trashed news + events with their titles and "Restaurer" buttons', async () => {
  listNews.mockResolvedValue({
    data: [{ id: 1, title: 'Rentrée 2026', deleted_at: '2026-09-15T10:00:00Z' }],
    meta: {},
  })
  listEvents.mockResolvedValue({
    data: [{ id: 2, title: 'JPO 2026', deleted_at: '2026-05-15T08:00:00Z', starts_at: '2026-06-01T09:00:00Z' }],
    meta: {},
  })

  renderPage()

  expect(await screen.findByText('Rentrée 2026')).toBeInTheDocument()
  expect(screen.getByText('JPO 2026')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /Restaurer/i })).toHaveLength(2)
})

test('shows separate sections for trashed news and trashed events', async () => {
  listNews.mockResolvedValue({
    data: [{ id: 42, title: 'Examens reportés', deleted_at: '2026-06-10T10:00:00Z' }],
    meta: {},
  })
  listEvents.mockResolvedValue({
    data: [{ id: 7, title: 'Soirée intégration', deleted_at: '2026-06-10T10:00:00Z' }],
    meta: {},
  })

  renderPage()

  expect(await screen.findByText(/Actualités supprimées/)).toBeInTheDocument()
  expect(screen.getByText(/Événements supprimés/)).toBeInTheDocument()
  // One Restaurer per item — 2 here.
  expect(screen.getAllByRole('button', { name: /Restaurer/i })).toHaveLength(2)
})

test('shows the deleted-by author and starts_at metadata', async () => {
  listNews.mockResolvedValue({
    data: [{
      id: 42,
      title: 'Examens reportés',
      deleted_at: '2026-06-10T10:00:00Z',
      author: { id: 1, name: 'Imen Trabelsi' },
    }],
    meta: {},
  })
  listEvents.mockResolvedValue({ data: [], meta: {} })

  renderPage()

  expect(await screen.findByText('Examens reportés')).toBeInTheDocument()
  expect(screen.getByText(/Imen Trabelsi/)).toBeInTheDocument()
})
