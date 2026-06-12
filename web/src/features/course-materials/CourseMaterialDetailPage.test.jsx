import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import CourseMaterialDetailPage from './CourseMaterialDetailPage'

vi.mock('./api', () => ({
  getCourseMaterial: vi.fn(),
  courseMaterialDocumentUrl: (mid, did) => `/api/course-materials/${mid}/documents/${did}/file`,
  listCourseMaterialComments: vi.fn().mockResolvedValue({ data: [], meta: {} }),
  postCourseMaterialComment: vi.fn(),
  deleteCourseMaterialComment: vi.fn(),
}))

vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ user: { id: 1, name: 'Test', roles: ['admin'] } }),
}))

vi.mock('../../ui/toast', () => ({
  notifyError: vi.fn(),
  notifySuccess: vi.fn(),
}))

import { getCourseMaterial } from './api'

function renderRoute() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/course-materials/42']}>
        <Routes>
          <Route path="/course-materials/:id" element={<CourseMaterialDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getCourseMaterial.mockReset()
})

test('renders header strip + documents + content + forum charter', async () => {
  getCourseMaterial.mockResolvedValueOnce({
    id: 42,
    title: 'Transmission Numérique des données',
    description: 'Cours complet sur la transmission.',
    period: 'Semestre 2',
    subject: { id: 1, name: 'Transmission de données' },
    class_group: { id: 2, name: 'ING-2-D' },
    teacher: { id: 3, name: 'Ons BEN RHOUMA' },
    documents: [
      { id: 100, original_filename: 'Transmission des données_2026.pdf', mime_type: 'application/pdf', size_bytes: 632000 },
      { id: 101, original_filename: 'Codage en blocs.pdf', mime_type: 'application/pdf', size_bytes: 1_300_000 },
    ],
  })

  renderRoute()

  expect(await screen.findByRole('heading', { name: 'Transmission Numérique des données' })).toBeInTheDocument()
  expect(screen.getByText('Transmission de données')).toBeInTheDocument()
  expect(screen.getByText('Ons BEN RHOUMA')).toBeInTheDocument()
  expect(screen.getByText('ING-2-D')).toBeInTheDocument()
  expect(screen.getByText('Semestre 2')).toBeInTheDocument()

  const link1 = screen.getByRole('link', { name: /Transmission des données_2026\.pdf/ })
  expect(link1).toHaveAttribute('href', '/api/course-materials/42/documents/100/file')

  const link2 = screen.getByRole('link', { name: /Codage en blocs\.pdf/ })
  expect(link2).toHaveAttribute('href', '/api/course-materials/42/documents/101/file')

  expect(screen.getByText('Cours complet sur la transmission.')).toBeInTheDocument()
  expect(await screen.findByText(/Charte du forum/i)).toBeInTheDocument()
})

test('renders empty state when no documents', async () => {
  getCourseMaterial.mockResolvedValueOnce({
    id: 42,
    title: 'Vide',
    description: null,
    period: null,
    subject: { id: 1, name: 'X' },
    class_group: { id: 2, name: 'Y' },
    teacher: { id: 3, name: 'Z' },
    documents: [],
  })

  renderRoute()

  expect(await screen.findByText(/Aucun document attaché/i)).toBeInTheDocument()
  expect(screen.getByText(/Aucun contenu fourni/i)).toBeInTheDocument()
})
