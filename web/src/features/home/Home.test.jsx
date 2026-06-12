import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import Home from './Home'

vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({ data: [], meta: { total: 4 } }),
}))
vi.mock('../specialties/api', () => ({
  listSpecialties: vi.fn().mockResolvedValue({ data: [], meta: { total: 8 } }),
}))
vi.mock('../levels/api', () => ({
  listLevels: vi.fn().mockResolvedValue({ data: [], meta: { total: 5 } }),
}))
vi.mock('../subjects/api', () => ({
  listSubjects: vi.fn().mockResolvedValue({ data: [], meta: { total: 5 } }),
}))
vi.mock('../class-groups/api', () => ({
  listClassGroups: vi.fn().mockResolvedValue({ data: [], meta: { total: 3 } }),
}))
vi.mock('../course-sessions/api', () => ({
  listCourseSessions: vi.fn().mockResolvedValue({ data: [], meta: { total: 4 } }),
}))

function renderHomeWithAuth(roles = ['admin']) {
  const ctx = {
    user: { id: 1, name: 'Bechir', email: 'bechir@example.test', roles },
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
          <Home />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('greets the authed user by name', () => {
  renderHomeWithAuth()
  expect(screen.getByText(/bienvenue/i)).toBeInTheDocument()
  expect(screen.getByText(/bechir/i)).toBeInTheDocument()
})

test('shows admin quick actions for admin user', async () => {
  renderHomeWithAuth(['admin'])
  expect(await screen.findByText(/distribuer les groupes/i)).toBeInTheDocument()
  expect(screen.getByText(/gérer les étudiants/i)).toBeInTheDocument()
})

test('pure-student user is redirected to /me dashboard (no Home cards rendered)', () => {
  renderHomeWithAuth(['student'])
  // Redirect — no overview / nav cards should render.
  expect(screen.queryByText(/distribuer les groupes/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/Vue d'ensemble/i)).not.toBeInTheDocument()
})

test('multi-role student (e.g. student + teacher) keeps the Home overview', async () => {
  renderHomeWithAuth(['student', 'teacher'])
  // Multi-role users skip the redirect and see the regular Home with their action cards.
  expect(await screen.findByText(/mon dossier/i)).toBeInTheDocument()
  expect(screen.queryByText(/distribuer les groupes/i)).not.toBeInTheDocument()
})
