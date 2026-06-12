import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import { ConfirmProvider } from '../../ui/ConfirmDialog'
import AssignmentsPage from './AssignmentsPage'

vi.mock('./api', () => ({
  listAssignments: vi.fn(),
  deleteAssignment: vi.fn(),
}))

vi.mock('./NewAssignmentModal', () => ({
  default: () => <div role="dialog" aria-label="Nouveau devoir">MOCK_NEW</div>,
}))

import { listAssignments } from './api'

const SAMPLE = {
  id: 1,
  title: 'Contrôle Chapitre 1',
  type: 'controle',
  max_score: 20,
  due_date: '2026-06-15',
  is_published: false,
  status: 'draft',
  grades_count: 0,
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
            <AssignmentsPage />
          </MemoryRouter>
        </ConfirmProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(() => listAssignments.mockReset())

test('admin sees the full page with create + delete actions', async () => {
  listAssignments.mockResolvedValue({
    data: [SAMPLE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage({ id: 1, name: 'Admin', roles: ['admin'] })

  expect(await screen.findByText('Contrôle Chapitre 1')).toBeInTheDocument()
  expect(screen.getByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  expect(screen.getByText('Brouillon')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /saisir les notes/i })).toHaveAttribute('href', '/assignments/1')
  expect(screen.getByRole('button', { name: /nouveau devoir/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /supprimer/i })).toBeInTheDocument()
})

test('admin clicking Nouveau devoir opens the modal', async () => {
  listAssignments.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })
  renderPage({ id: 1, name: 'Admin', roles: ['admin'] })

  fireEvent.click(await screen.findByRole('button', { name: /nouveau devoir/i }))
  expect(await screen.findByRole('dialog', { name: /nouveau devoir/i })).toBeInTheDocument()
})

test('teacher (owner) sees Nouveau devoir + Supprimer + Saisir les notes on their own draft', async () => {
  listAssignments.mockResolvedValue({
    data: [SAMPLE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  // Teacher id matches SAMPLE.teacher_id (100) and the draft is theirs.
  renderPage({ id: 100, name: 'Anis Hamdi', roles: ['teacher'] })

  await screen.findByText('Contrôle Chapitre 1')
  expect(screen.getByRole('button', { name: /nouveau devoir/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /supprimer/i })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /saisir les notes/i })).toHaveAttribute('href', '/assignments/1')
})

test("teacher cannot delete a devoir they don't own", async () => {
  listAssignments.mockResolvedValue({
    data: [SAMPLE], // teacher_id = 100
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage({ id: 999, name: 'Other Teacher', roles: ['teacher'] })

  await screen.findByText('Contrôle Chapitre 1')
  expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
  // Read-only "Voir le détail" — saisie blocked because not owner.
  expect(screen.getByRole('link', { name: /voir le détail/i })).toBeInTheDocument()
})

test('teacher loses Saisir les notes once their draft has been submitted', async () => {
  listAssignments.mockResolvedValue({
    data: [{ ...SAMPLE, status: 'submitted' }],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage({ id: 100, name: 'Anis Hamdi', roles: ['teacher'] })

  await screen.findByText('Contrôle Chapitre 1')
  // Status badge — "À valider" also appears in the status filter <option>, hence getAllByText.
  expect(screen.getAllByText(/À valider/i).length).toBeGreaterThan(0)
  // Once submitted, the action label flips to "Voir le détail" — locked for editing.
  expect(screen.getByRole('link', { name: /voir le détail/i })).toBeInTheDocument()
  // No Supprimer either — teacher can't delete after submission.
  expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
})

test("agent sees the inbox (À valider as default), no authoring buttons", async () => {
  listAssignments.mockResolvedValue({
    data: [SAMPLE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage({ id: 200, name: 'Agent', roles: ['agent'] })

  await screen.findByText('Contrôle Chapitre 1')
  // Agent doesn't author — only publishes.
  expect(screen.queryByRole('button', { name: /nouveau devoir/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /supprimer/i })).not.toBeInTheDocument()
})

test('published assignment shows the published badge', async () => {
  listAssignments.mockResolvedValue({
    data: [{ ...SAMPLE, status: 'published', is_published: true, grades_count: 28 }],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage({ id: 1, name: 'Admin', roles: ['admin'] })

  expect(await screen.findByText('Publié')).toBeInTheDocument()
  expect(screen.getByText(/28 étudiants/i)).toBeInTheDocument()
})
