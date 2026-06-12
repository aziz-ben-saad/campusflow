import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import TeachersPage from './TeachersPage'

vi.mock('./api', () => ({
  listTeachers: vi.fn().mockResolvedValue({
    data: [
      { id: 10, name: 'Anis Hamdi', email: 'anis.hamdi@enseignant.test' },
      { id: 11, name: 'Faten Ben Salah', email: 'faten.bensalah@enseignant.test' },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  }),
  createTeacher: vi.fn().mockResolvedValue({ id: 99 }),
  updateTeacher: vi.fn().mockResolvedValue({}),
  deleteTeacher: vi.fn().mockResolvedValue(undefined),
}))

const fakeAdmin = { id: 1, name: 'Admin', email: 'admin@test.com', roles: ['admin'] }
const fakeAgent = { id: 2, name: 'Agent', email: 'agent@test.com', roles: ['agent'] }

function renderPage(user = fakeAdmin) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={{ user }}>
        <TeachersPage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

test('admin sees the teacher list with name + email', async () => {
  renderPage(fakeAdmin)

  expect(await screen.findByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('Faten Ben Salah')).toBeInTheDocument()
  expect(screen.getByText('anis.hamdi@enseignant.test')).toBeInTheDocument()
})

test('admin sees + Nouveau button and per-row actions', async () => {
  renderPage(fakeAdmin)
  await screen.findByText('Anis Hamdi')

  expect(screen.getByText('+ Nouveau')).toBeInTheDocument()
  // Two rows = two pairs of edit/delete icon buttons (label = aria-label).
  expect(screen.getByLabelText(/Modifier Anis Hamdi/)).toBeInTheDocument()
  expect(screen.getByLabelText(/Supprimer Faten Ben Salah/)).toBeInTheDocument()
})

test('agent does NOT see + Nouveau (admin-only management)', async () => {
  renderPage(fakeAgent)
  await screen.findByText('Anis Hamdi')

  expect(screen.queryByText('+ Nouveau')).not.toBeInTheDocument()
  expect(screen.queryByLabelText(/Modifier/)).not.toBeInTheDocument()
})

test('+ Nouveau opens form with name/email/password fields; Annuler closes', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Anis Hamdi')

  await user.click(screen.getByText('+ Nouveau'))
  expect(await screen.findByLabelText(/^Nom complet/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Email/)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Mot de passe/)).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText(/^Nom complet/)).not.toBeInTheDocument()
})

test('clicking Modifier pre-fills name + email and password is empty (kept-as-is)', async () => {
  const user = userEvent.setup()
  renderPage(fakeAdmin)
  await screen.findByText('Anis Hamdi')

  await user.click(screen.getByLabelText(/Modifier Anis Hamdi/))
  expect(await screen.findByDisplayValue('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByDisplayValue('anis.hamdi@enseignant.test')).toBeInTheDocument()
  // Password input is empty when editing — admin only sets it if changing it.
  const password = screen.getByLabelText(/^Nouveau mot de passe/)
  expect(password.value).toBe('')
})
