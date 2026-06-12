import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import NewsPage from './NewsPage'
import { listNews, createNews } from './api'

vi.mock('./api', () => ({
  listNews: vi.fn(),
  createNews: vi.fn(),
  updateNews: vi.fn(),
  deleteNews: vi.fn(),
}))

function renderPage(roles = ['student']) {
  const ctx = {
    user: { id: 1, name: 'Test', email: 't@t', roles },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    isLoggingIn: false,
    loginError: null,
    logout: vi.fn(),
    isLoggingOut: false,
  }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AuthContext.Provider value={ctx}>
          <NewsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listNews.mockReset()
  createNews.mockReset()
})

const FIXTURE = {
  data: [
    {
      id: 1,
      title: 'Reprise des cours',
      excerpt: 'Lundi 5 mai.',
      body: 'Les cours reprennent…',
      published_at: '2026-04-30T10:00:00.000000Z',
      is_published: true,
      is_draft: false,
      author_id: 10,
      author: { id: 10, name: 'Bechir' },
    },
  ],
  meta: { current_page: 1, last_page: 1, total: 1, per_page: 10 },
}

test('student sees the news feed without action buttons', async () => {
  listNews.mockResolvedValue(FIXTURE)

  renderPage(['student'])

  expect(await screen.findByText('Reprise des cours')).toBeInTheDocument()
  expect(screen.getByText('Lundi 5 mai.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /nouvelle/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /modifier/i })).not.toBeInTheDocument()
})

test('admin sees Nouvelle button + edit/delete on each card', async () => {
  listNews.mockResolvedValue({
    data: [
      { ...FIXTURE.data[0], is_draft: true, is_published: false, published_at: null },
    ],
    meta: FIXTURE.meta,
  })

  renderPage(['admin'])

  expect(await screen.findByText('Reprise des cours')).toBeInTheDocument()
  // Badge says "Brouillon" (singular); the filter option says "Brouillons" — match exact singular.
  expect(screen.getByText('Brouillon')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /nouvelle/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /modifier/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /supprimer/i })).toBeInTheDocument()
})

test('admin can open create modal and submit', async () => {
  listNews.mockResolvedValue(FIXTURE)
  createNews.mockResolvedValue({ id: 99 })

  renderPage(['admin'])

  fireEvent.click(await screen.findByRole('button', { name: /nouvelle/i }))
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent(/Nouvelle actualité/i)

  fireEvent.change(dialog.querySelector('input[placeholder*="Reprise"]'), {
    target: { value: 'Annonce test' },
  })
  // body textarea is the second textarea (first is excerpt).
  const textareas = dialog.querySelectorAll('textarea')
  fireEvent.change(textareas[1], { target: { value: 'Corps du test' } })

  fireEvent.click(dialog.querySelector('button[type="submit"]'))

  await waitFor(() => expect(createNews).toHaveBeenCalledTimes(1))
  expect(createNews).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Annonce test',
    body: 'Corps du test',
  }))
})
