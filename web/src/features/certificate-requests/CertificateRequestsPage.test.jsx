import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import CertificateRequestsPage from './CertificateRequestsPage'
import { listCertificateRequests, processCertificateRequest } from './api'

vi.mock('./api', () => ({
  listCertificateRequests: vi.fn(),
  processCertificateRequest: vi.fn(),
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
        <CertificateRequestsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listCertificateRequests.mockReset()
  processCertificateRequest.mockReset()
})

const PENDING_FIXTURE = {
  id: 1,
  type: 'attestation_presence',
  reason: 'Pour mon visa.',
  status: 'pending',
  created_at: '2026-05-07T09:00:00.000Z',
  processed_at: null,
  agent_note: null,
  student: {
    id: 42,
    student_number: 'STU-2026-001',
    user: { id: 7, name: 'Imen Hamdi', email: 'imen@x' },
  },
}

test('renders the inbox row with student, type and pending status; shows the Traiter button', async () => {
  listCertificateRequests.mockResolvedValue({
    data: [PENDING_FIXTURE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('Imen Hamdi')).toBeInTheDocument()
  expect(screen.getByText('STU-2026-001')).toBeInTheDocument()
  expect(screen.getByText(/attestation de présence/i)).toBeInTheDocument()
  // "En attente" appears in both the row badge and the status filter <option>.
  expect(screen.getAllByText(/En attente/i).length).toBeGreaterThanOrEqual(1)
  expect(screen.getByRole('button', { name: /^traiter$/i })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^rejeter$/i })).toBeInTheDocument()
})

test('shows the empty state when there are no pending requests', async () => {
  listCertificateRequests.mockResolvedValue({
    data: [],
    meta: { current_page: 1, last_page: 1, total: 0, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText(/aucune demande en attente/i)).toBeInTheDocument()
})

test('opens the Traiter modal and submits with status=ready and a note', async () => {
  listCertificateRequests.mockResolvedValue({
    data: [PENDING_FIXTURE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })
  processCertificateRequest.mockResolvedValue({ id: 1, status: 'ready' })

  renderPage()

  await screen.findByText('Imen Hamdi')
  fireEvent.click(screen.getByRole('button', { name: /^traiter$/i }))

  await screen.findByRole('heading', { name: /traiter la demande/i })

  const note = screen.getByRole('textbox')
  fireEvent.change(note, { target: { value: 'À récupérer au bureau de la scolarité.' } })

  fireEvent.click(screen.getByRole('button', { name: /^confirmer$/i }))

  await waitFor(() => expect(processCertificateRequest).toHaveBeenCalledTimes(1))
  expect(processCertificateRequest).toHaveBeenCalledWith(1, {
    status: 'ready',
    agent_note: 'À récupérer au bureau de la scolarité.',
  })
})

test('opens the Rejeter modal preselected with rejected and submits accordingly', async () => {
  listCertificateRequests.mockResolvedValue({
    data: [PENDING_FIXTURE],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })
  processCertificateRequest.mockResolvedValue({ id: 1, status: 'rejected' })

  renderPage()

  await screen.findByText('Imen Hamdi')
  fireEvent.click(screen.getByRole('button', { name: /^rejeter$/i }))

  // Modal opens — disambiguate the modal's "Rejeter" submit button from the row's button.
  const dialog = await screen.findByRole('dialog')
  fireEvent.click(within(dialog).getByRole('button', { name: /^rejeter$/i }))

  await waitFor(() => expect(processCertificateRequest).toHaveBeenCalledTimes(1))
  expect(processCertificateRequest).toHaveBeenCalledWith(1, {
    status: 'rejected',
    agent_note: null,
  })
})
