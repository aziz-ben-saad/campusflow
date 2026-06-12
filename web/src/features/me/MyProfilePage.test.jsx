import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import { AuthContext } from '../auth/AuthProvider'
import MyProfilePage from './MyProfilePage'
import { updateMyProfile } from './api'

vi.mock('./api', () => ({
  updateMyProfile: vi.fn(),
  uploadMyAvatar: vi.fn(),
  deleteMyAvatar: vi.fn(),
  getMyStudent: vi.fn(),
  listMyEnrollments: vi.fn(),
  listMySessions: vi.fn(),
  getSessionAttendance: vi.fn(),
  bulkUpsertAttendance: vi.fn(),
  listMyAbsences: vi.fn(),
  uploadMyJustification: vi.fn(),
  listMyEventRegistrations: vi.fn(),
}))
vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

function renderPage(user = { id: 1, name: 'Imen Trabelsi', email: 'imen@test.com', roles: ['student'] }) {
  const ctx = { user }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AuthContext.Provider value={ctx}>
        <MyProfilePage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  updateMyProfile.mockReset()
})

test('renders profile form pre-filled with current user info', () => {
  renderPage()

  expect(screen.getByDisplayValue('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByDisplayValue('imen@test.com')).toBeInTheDocument()
})

test('password section is collapsed by default', () => {
  renderPage()

  expect(screen.queryByLabelText(/Mot de passe actuel/i)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Changer le mot de passe/i })).toBeInTheDocument()
})

test('clicking Changer le mot de passe opens the password form', async () => {
  const user = userEvent.setup()
  renderPage()

  await user.click(screen.getByRole('button', { name: /Changer le mot de passe/i }))
  expect(await screen.findByLabelText(/Mot de passe actuel/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/^Nouveau mot de passe/i)).toBeInTheDocument()
  expect(screen.getByLabelText(/Confirmer le nouveau mot de passe/i)).toBeInTheDocument()
})

test('submitting profile form calls updateMyProfile with name + email only', async () => {
  updateMyProfile.mockResolvedValue({ id: 1, name: 'New Name', email: 'imen@test.com' })
  renderPage()

  fireEvent.change(screen.getByDisplayValue('Imen Trabelsi'), { target: { value: 'New Name' } })
  fireEvent.submit(screen.getByRole('form', { name: /Informations personnelles/i }))

  await waitFor(() => expect(updateMyProfile).toHaveBeenCalled())
  const lastCall = updateMyProfile.mock.calls.at(-1)?.[0]
  expect(lastCall).toEqual({ name: 'New Name', email: 'imen@test.com' })
})

test('submitting password form calls updateMyProfile with current_password + new + confirmation', async () => {
  updateMyProfile.mockResolvedValue({ id: 1 })
  const user = userEvent.setup()
  renderPage()

  await user.click(screen.getByRole('button', { name: /Changer le mot de passe/i }))

  await user.type(screen.getByLabelText(/Mot de passe actuel/i), 'old-pw')
  await user.type(screen.getByLabelText(/^Nouveau mot de passe/i), 'new-strong-pw')
  await user.type(screen.getByLabelText(/Confirmer le nouveau mot de passe/i), 'new-strong-pw')

  fireEvent.submit(screen.getByRole('form', { name: /Changer le mot de passe/i }))

  await waitFor(() => expect(updateMyProfile).toHaveBeenCalled())
  const lastCall = updateMyProfile.mock.calls.at(-1)?.[0]
  expect(lastCall).toEqual({
    current_password: 'old-pw',
    password: 'new-strong-pw',
    password_confirmation: 'new-strong-pw',
  })
})

test('field-level errors from API surface in the form', async () => {
  updateMyProfile.mockRejectedValue({
    response: { data: { errors: { email: ['Cet email est déjà utilisé.'] } } },
  })

  renderPage()

  fireEvent.change(screen.getByDisplayValue('imen@test.com'), { target: { value: 'taken@test.com' } })
  fireEvent.submit(screen.getByRole('form', { name: /Informations personnelles/i }))

  expect(await screen.findByText('Cet email est déjà utilisé.')).toBeInTheDocument()
})
