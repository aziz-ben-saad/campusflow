import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import NotificationsPage from './NotificationsPage'
import {
  listMyNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification,
} from './api'

vi.mock('./api', () => ({
  listMyNotifications: vi.fn(),
  getMyUnreadCount: vi.fn(),
  markNotificationAsRead: vi.fn(),
  markAllNotificationsAsRead: vi.fn(),
  deleteNotification: vi.fn(),
}))

vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <NotificationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  Object.values({ listMyNotifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification })
    .forEach((fn) => fn.mockReset())
})

const FIXTURE = {
  data: [
    {
      id: 'abc-123',
      type: 'App\\Notifications\\EventCancelledNotification',
      payload: {
        type: 'event_cancelled',
        event_id: 1,
        event_title: 'JPO 2026',
        event_starts_at: '2099-06-01T09:00:00Z',
        reason: 'COVID outbreak',
      },
      read_at: null,
      is_read: false,
      created_at: '2026-05-02T10:00:00Z',
    },
    {
      id: 'def-456',
      type: 'App\\Notifications\\EventCancelledNotification',
      payload: {
        type: 'event_cancelled',
        event_id: 2,
        event_title: 'Soirée intégration',
        event_starts_at: '2099-07-01T19:00:00Z',
        reason: null,
      },
      read_at: '2026-05-01T10:00:00Z',
      is_read: true,
      created_at: '2026-05-01T09:00:00Z',
    },
  ],
  meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
}

test('renders cancellation notifications with event title + reason', async () => {
  listMyNotifications.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText(/« JPO 2026 »/)).toBeInTheDocument()
  expect(screen.getByText(/COVID outbreak/)).toBeInTheDocument()
  expect(screen.getByText(/« Soirée intégration »/)).toBeInTheDocument()
  // First (unread) has the "Nouveau" badge.
  expect(screen.getByText('Nouveau')).toBeInTheDocument()
  // "Tout marquer comme lu" appears because at least one is unread.
  expect(screen.getByRole('button', { name: /Tout marquer comme lu/i })).toBeInTheDocument()
})

test('only-unread filter calls API with unreadOnly=true', async () => {
  listMyNotifications.mockResolvedValue(FIXTURE)
  renderPage()
  await screen.findByText(/JPO 2026/)
  fireEvent.click(screen.getByRole('button', { name: /^Non lues$/i }))

  await waitFor(() => {
    const call = listMyNotifications.mock.calls.find((c) => c[0]?.unreadOnly === true)
    expect(call).toBeTruthy()
  })
})

test('clicking mark-as-read on an unread notification calls the API', async () => {
  listMyNotifications.mockResolvedValue(FIXTURE)
  markNotificationAsRead.mockResolvedValue({ id: 'abc-123', is_read: true })

  renderPage()
  await screen.findByText(/JPO 2026/)

  fireEvent.click(screen.getByLabelText('Marquer comme lu'))

  await waitFor(() => expect(markNotificationAsRead).toHaveBeenCalledWith('abc-123'))
})

test('mark-all-as-read button calls the API', async () => {
  listMyNotifications.mockResolvedValue(FIXTURE)
  markAllNotificationsAsRead.mockResolvedValue(3)

  renderPage()
  await screen.findByText(/JPO 2026/)
  fireEvent.click(screen.getByRole('button', { name: /Tout marquer comme lu/i }))

  await waitFor(() => expect(markAllNotificationsAsRead).toHaveBeenCalledTimes(1))
})

test('renders news_published notification with title link to /news', async () => {
  listMyNotifications.mockResolvedValue({
    data: [
      {
        id: 'news-1',
        type: 'App\\Notifications\\NewsPublishedNotification',
        payload: {
          type: 'news_published',
          news_id: 7,
          news_title: 'Rentrée 2026',
          published_at: '2026-09-01T08:00:00Z',
        },
        read_at: null,
        is_read: false,
        created_at: '2026-09-01T08:00:00Z',
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText(/Nouvelle actualité/)).toBeInTheDocument()
  const link = screen.getByRole('link', { name: /« Rentrée 2026 »/ })
  expect(link).toHaveAttribute('href', '/news')
})

test('empty state shown when no notifications', async () => {
  listMyNotifications.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText(/Aucune notification\./)).toBeInTheDocument()
  // No "Tout marquer comme lu" button when nothing unread.
  expect(screen.queryByRole('button', { name: /Tout marquer comme lu/i })).not.toBeInTheDocument()
})
