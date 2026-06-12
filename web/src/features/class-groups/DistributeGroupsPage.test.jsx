import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import DistributeGroupsPage from './DistributeGroupsPage'

vi.mock('../academic-years/api', () => ({
  listAcademicYears: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: '2025-2026', is_current: true }],
    meta: { current_page: 1 },
  }),
}))

vi.mock('../departments/api', () => ({
  listDepartments: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'Informatique', code: 'INFO' }],
    meta: { current_page: 1 },
  }),
}))

vi.mock('../specialties/api', () => ({
  listSpecialties: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'Génie Logiciel', code: 'GL' }],
    meta: { current_page: 1 },
  }),
}))

vi.mock('../levels/api', () => ({
  listLevels: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'L1', rank: 1 }],
    meta: { current_page: 1 },
  }),
}))

vi.mock('./api', () => ({
  distributeClassGroups: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <DistributeGroupsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

test('renders the four selects, force checkbox, and submit button', async () => {
  renderPage()

  expect(screen.getByLabelText(/année académique/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/département/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/spécialité/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/niveau/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/force/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /distribuer/i })).toBeInTheDocument()
})

test('submit button is disabled until required selects are picked', () => {
  renderPage()
  const button = screen.getByRole('button', { name: /distribuer/i })
  expect(button).toBeDisabled()
})
