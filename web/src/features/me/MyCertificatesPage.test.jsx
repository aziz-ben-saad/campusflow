import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyCertificatesPage from './MyCertificatesPage'
import { listMyCertificateRequests, createMyCertificateRequest } from './api'

vi.mock('./api', () => ({
  listMyCertificateRequests: vi.fn(),
  createMyCertificateRequest: vi.fn(),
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
        <MyCertificatesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listMyCertificateRequests.mockReset()
  createMyCertificateRequest.mockReset()
})

test('renders the empty state and the new-request button when no requests yet', async () => {
  listMyCertificateRequests.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText(/aucune demande en cours/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /nouvelle demande/i })).toBeInTheDocument()
})

test('renders the requests with type label, status badge, and processed metadata', async () => {
  listMyCertificateRequests.mockResolvedValue({
    data: [
      {
        id: 1,
        student_id: 42,
        type: 'attestation_presence',
        reason: 'Pour mon visa.',
        status: 'ready',
        agent_note: 'À récupérer au bureau de la scolarité.',
        created_at: '2026-05-07T09:00:00.000Z',
        processed_at: '2026-05-07T11:30:00.000Z',
      },
      {
        id: 2,
        student_id: 42,
        type: 'releve_notes',
        reason: null,
        status: 'pending',
        agent_note: null,
        created_at: '2026-05-07T10:00:00.000Z',
        processed_at: null,
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 2, per_page: 15 },
  })

  renderPage()

  // Wait for actual row data — not the page header description that already mentions
  // these certificate types.
  expect(await screen.findByText(/À récupérer au bureau/i)).toBeInTheDocument()
  expect(screen.getAllByText(/Attestation de présence/i).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/Relevé de notes/i).length).toBeGreaterThan(0)
  expect(screen.getByText(/Prête à retirer/i)).toBeInTheDocument()
  expect(screen.getByText(/En attente/i)).toBeInTheDocument()
})

test('opens the new-request modal and submits the chosen type + reason', async () => {
  listMyCertificateRequests.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })
  createMyCertificateRequest.mockResolvedValue({ id: 99, status: 'pending' })

  renderPage()

  await screen.findByText(/aucune demande en cours/i)
  fireEvent.click(screen.getByRole('button', { name: /nouvelle demande/i }))

  await screen.findByRole('heading', { name: /nouvelle demande de certificat/i })

  // Default selected type is attestation_presence — switch to attestation_stage.
  const typeSelect = screen.getByRole('combobox')
  fireEvent.change(typeSelect, { target: { value: 'attestation_stage' } })

  const reason = screen.getByRole('textbox')
  fireEvent.change(reason, { target: { value: 'Pour mon stage à TacTic.' } })

  fireEvent.click(screen.getByRole('button', { name: /envoyer la demande/i }))

  await waitFor(() => expect(createMyCertificateRequest).toHaveBeenCalledTimes(1))
  expect(createMyCertificateRequest).toHaveBeenCalledWith({
    type: 'attestation_stage',
    reason: 'Pour mon stage à TacTic.',
  })
})

test('shows the no-student-record empty state on 404', async () => {
  listMyCertificateRequests.mockRejectedValue({ response: { status: 404 } })
  renderPage()
  expect(await screen.findByText(/pas de dossier étudiant/i)).toBeInTheDocument()
})
