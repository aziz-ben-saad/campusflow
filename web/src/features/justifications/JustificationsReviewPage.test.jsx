import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import JustificationsReviewPage from './JustificationsReviewPage'
import { listJustifications, validateJustification, bulkValidateJustifications } from './api'

vi.mock('./api', () => ({
  listJustifications: vi.fn(),
  validateJustification: vi.fn(),
  bulkValidateJustifications: vi.fn(),
  justificationFileUrl: (id) => `/api/justifications/${id}/file`,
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
        <JustificationsReviewPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listJustifications.mockReset()
  validateJustification.mockReset()
  bulkValidateJustifications.mockReset()
})

const PENDING_FIXTURE = {
  data: [
    {
      id: 1,
      status: 'pending',
      reason: 'Maladie attestée par certificat médical.',
      has_file: true,
      original_filename: 'cert.pdf',
      absence: {
        id: 10,
        student: {
          id: 100,
          student_number: 'ETU-20250001',
          user: { id: 200, name: 'Imen Trabelsi' },
        },
        course_session: {
          id: 50,
          session_date: '2026-04-15',
          start_time: '08:30',
          end_time: '10:00',
          subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
          class_group: { id: 10, name: 'L1-INFO-A' },
        },
      },
    },
  ],
  meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
}

test('renders pending justifications with student + Approuver/Rejeter buttons', async () => {
  listJustifications.mockResolvedValue(PENDING_FIXTURE)

  renderPage()

  expect(await screen.findByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('Algorithmique')).toBeInTheDocument()
  // Row exposes the action buttons.
  expect(screen.getByRole('button', { name: /valider/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /rejeter/i })).toBeInTheDocument()
})

test('clicking Rejeter opens modal pre-set to rejected and submits with note', async () => {
  listJustifications.mockResolvedValue(PENDING_FIXTURE)
  validateJustification.mockResolvedValue({ id: 1, status: 'rejected' })

  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: /rejeter/i }))
  // Modal opens with rejected pre-selected.
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toHaveTextContent(/Valider la justification/i)

  // Add note + submit (scope to modal so the row's "Rejeter" button doesn't clash).
  const textarea = dialog.querySelector('textarea')
  fireEvent.change(textarea, { target: { value: 'Document illisible.' } })
  const dialogRejectBtn = Array.from(dialog.querySelectorAll('button'))
    .find((b) => /^rejeter$/i.test(b.textContent.trim()))
  fireEvent.click(dialogRejectBtn)

  await waitFor(() => expect(validateJustification).toHaveBeenCalledTimes(1))
  expect(validateJustification).toHaveBeenCalledWith(1, {
    status: 'rejected',
    validation_note: 'Document illisible.',
  })
})

const TWO_PENDING_FIXTURE = {
  data: [
    PENDING_FIXTURE.data[0],
    {
      id: 2,
      status: 'pending',
      reason: 'Rendez-vous administratif.',
      has_file: false,
      original_filename: null,
      absence: {
        id: 11,
        student: {
          id: 101,
          student_number: 'ETU-20250002',
          user: { id: 201, name: 'Yassine Khaled' },
        },
        course_session: {
          id: 51,
          session_date: '2026-04-16',
          start_time: '10:00',
          end_time: '11:30',
          subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
          class_group: { id: 10, name: 'L1-INFO-A' },
        },
      },
    },
  ],
  meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
}

test('select-all checkbox + Approuver tout calls bulkValidate with all pending ids', async () => {
  listJustifications.mockResolvedValue(TWO_PENDING_FIXTURE)
  bulkValidateJustifications.mockResolvedValue({ processed: 2, skipped: 0 })

  renderPage()

  await screen.findByText('Imen Trabelsi')

  // Click the "select all" checkbox in the header.
  fireEvent.click(screen.getByLabelText(/Tout sélectionner/i))

  // Bulk action bar shows.
  expect(await screen.findByText(/2 justifications sélectionnées/i)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /^approuver tout$/i }))

  await waitFor(() => expect(bulkValidateJustifications).toHaveBeenCalledTimes(1))
  expect(bulkValidateJustifications).toHaveBeenCalledWith({
    ids: expect.arrayContaining([1, 2]),
    status: 'approved',
  })
})

test('selecting one row + Rejeter tout posts only that id', async () => {
  listJustifications.mockResolvedValue(TWO_PENDING_FIXTURE)
  bulkValidateJustifications.mockResolvedValue({ processed: 1, skipped: 0 })

  renderPage()

  await screen.findByText('Imen Trabelsi')

  fireEvent.click(screen.getByLabelText('Sélectionner la justification 1'))
  expect(await screen.findByText(/1 justification sélectionnée/i)).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /^rejeter tout$/i }))

  await waitFor(() => expect(bulkValidateJustifications).toHaveBeenCalledTimes(1))
  expect(bulkValidateJustifications).toHaveBeenCalledWith({ ids: [1], status: 'rejected' })
})
