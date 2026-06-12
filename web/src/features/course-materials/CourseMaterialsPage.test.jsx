import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import { ConfirmProvider } from '../../ui/ConfirmDialog'
import CourseMaterialsPage from './CourseMaterialsPage'

vi.mock('./api', () => ({
  listCourseMaterials: vi.fn(),
  listMyCourseMaterials: vi.fn(),
  uploadCourseMaterial: vi.fn(),
  deleteCourseMaterial: vi.fn(),
  getCourseMaterial: vi.fn(),
  courseMaterialDocumentUrl: (mid, did) => `/api/course-materials/${mid}/documents/${did}/file`,
}))

vi.mock('./UploadCourseMaterialModal', () => ({
  default: () => <div role="dialog" aria-label="Envoyer un cours">MOCK_UPLOAD_MODAL</div>,
}))

import { listCourseMaterials, listMyCourseMaterials } from './api'

const SAMPLE_MATERIAL = {
  id: 1,
  title: 'Chap1 + Chap2 + TD1 + TD2',
  description: 'Slides du premier cours.',
  period: 'Semestre 2',
  documents_count: 3,
  created_at: '2026-05-04T10:00:00.000000Z',
  subject: { id: 10, name: 'Algorithmique', code: 'ALGO101' },
  class_group: { id: 20, name: 'L1-INFO-A' },
  teacher: { id: 100, name: 'Anis Hamdi' },
  teacher_id: 100,
}

function renderPage(user) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <ConfirmProvider>
          <MemoryRouter>
            <CourseMaterialsPage />
          </MemoryRouter>
        </ConfirmProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listCourseMaterials.mockReset()
  listMyCourseMaterials.mockReset()
})

test('teacher sees Envoyer un cours button and their modules with Afficher link to detail page', async () => {
  listCourseMaterials.mockResolvedValue({
    data: [SAMPLE_MATERIAL],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 25 },
  })

  renderPage({ id: 100, name: 'Anis Hamdi', roles: ['teacher'] })

  expect(await screen.findByText('Chap1 + Chap2 + TD1 + TD2')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /envoyer un cours/i })).toBeInTheDocument()
  expect(screen.getByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText('Semestre 2')).toBeInTheDocument()
  expect(screen.getByText(/3 fichiers/i)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /afficher/i })).toHaveAttribute('href', '/course-materials/1')
  expect(screen.getByRole('button', { name: /supprimer/i })).toBeInTheDocument()
})

test('clicking Envoyer un cours opens the upload modal', async () => {
  listCourseMaterials.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 25 },
  })

  renderPage({ id: 100, name: 'Prof', roles: ['teacher'] })

  fireEvent.click(await screen.findByRole('button', { name: /envoyer un cours/i }))
  expect(await screen.findByRole('dialog', { name: /envoyer un cours/i })).toBeInTheDocument()
})

test('student calls the self-service endpoint and cannot upload or delete', async () => {
  listMyCourseMaterials.mockResolvedValue({
    data: [SAMPLE_MATERIAL],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 25 },
  })

  renderPage({ id: 999, name: 'Étudiant', roles: ['student'] })

  expect(await screen.findByText('Chap1 + Chap2 + TD1 + TD2')).toBeInTheDocument()
  expect(listMyCourseMaterials).toHaveBeenCalled()
  expect(listCourseMaterials).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: /envoyer un cours/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
})

test('teacher cannot delete a colleague\'s module', async () => {
  const colleagueMaterial = { ...SAMPLE_MATERIAL, id: 2, teacher_id: 200, teacher: { id: 200, name: 'Autre Prof' } }
  listCourseMaterials.mockResolvedValue({
    data: [colleagueMaterial],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 25 },
  })

  renderPage({ id: 100, name: 'Anis Hamdi', roles: ['teacher'] })

  await screen.findByText('Chap1 + Chap2 + TD1 + TD2')
  expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
})
