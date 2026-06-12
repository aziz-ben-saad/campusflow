import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyGradesPage from './MyGradesPage'

vi.mock('../assignments/api', () => ({
  listMyGrades: vi.fn(),
}))

import { listMyGrades } from '../assignments/api'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MyGradesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => listMyGrades.mockReset())

test('groups grades by subject and shows the score', async () => {
  listMyGrades.mockResolvedValueOnce({
    data: [
      {
        id: 1,
        score: '15.50',
        comment: 'Bon travail',
        graded_at: '2026-05-01T10:00:00Z',
        assignment: {
          id: 10,
          title: 'Contrôle Chapitre 1',
          type: 'controle',
          due_date: '2026-04-30',
          max_score: '20.00',
          subject: { id: 100, name: 'Algorithmique', code: 'ALGO101' },
          class_group: { id: 5, name: 'L1-INFO-A' },
          teacher: { id: 200, name: 'Anis Hamdi' },
        },
      },
      {
        id: 2,
        score: '12.00',
        comment: null,
        graded_at: '2026-05-02T10:00:00Z',
        assignment: {
          id: 11,
          title: 'TP Listes Chaînées',
          type: 'tp',
          due_date: '2026-05-01',
          max_score: '20.00',
          subject: { id: 100, name: 'Algorithmique', code: 'ALGO101' },
          class_group: { id: 5, name: 'L1-INFO-A' },
          teacher: { id: 200, name: 'Anis Hamdi' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 50 },
  })

  renderPage()

  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('Contrôle Chapitre 1')).toBeInTheDocument()
  expect(screen.getByText('TP Listes Chaînées')).toBeInTheDocument()
  // Each grade shows its score
  expect(screen.getByText('15.50')).toBeInTheDocument()
  expect(screen.getByText('12.00')).toBeInTheDocument()
  // Comment visible
  expect(screen.getByText('Bon travail')).toBeInTheDocument()
})

test('empty state when no published grades', async () => {
  listMyGrades.mockResolvedValueOnce({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 50 },
  })

  renderPage()

  expect(await screen.findByText(/Aucune note publiée/i)).toBeInTheDocument()
})
