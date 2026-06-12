import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyAbsencesPage from './MyAbsencesPage'
import { listMyAbsences, uploadMyJustification, deleteMyJustification } from './api'

vi.mock('./api', () => ({
  listMyAbsences: vi.fn(),
  uploadMyJustification: vi.fn(),
  deleteMyJustification: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MyAbsencesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  listMyAbsences.mockReset()
  uploadMyJustification.mockReset()
  deleteMyJustification.mockReset()
})

test('renders an absence row and exposes the Justifier button when no justification yet', async () => {
  listMyAbsences.mockResolvedValue({
    data: [
      {
        id: 1,
        status: 'absent',
        justification: null,
        course_session: {
          id: 100,
          session_date: '2026-04-15',
          start_time: '08:30',
          end_time: '10:00',
          subject: { id: 1, name: 'Algorithmique', code: 'ALGO101' },
          class_group: { id: 10, name: 'L1-INFO-A' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('Algorithmique')).toBeInTheDocument()
  expect(screen.getByText('15/04/2026')).toBeInTheDocument()
  expect(screen.getByText('L1-INFO-A')).toBeInTheDocument()
  // Justifier button should be present.
  expect(screen.getByRole('button', { name: /justifier/i })).toBeInTheDocument()
})

test('hides the Justifier button when justification exists, shows its status', async () => {
  listMyAbsences.mockResolvedValue({
    data: [
      {
        id: 2,
        status: 'absent',
        justification: { id: 9, status: 'pending' },
        course_session: {
          id: 200,
          session_date: '2026-04-20',
          start_time: '14:00',
          end_time: '15:30',
          subject: { id: 2, name: 'POO', code: 'POO201' },
          class_group: { id: 11, name: 'L2-INFO-GL-A' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('POO')).toBeInTheDocument()
  expect(screen.getByText(/En attente/i)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /justifier/i })).not.toBeInTheDocument()
})

test('opens the justifier modal and submits with reason + file', async () => {
  listMyAbsences.mockResolvedValue({
    data: [
      {
        id: 3,
        status: 'absent',
        justification: null,
        course_session: {
          id: 300,
          session_date: '2026-04-25',
          start_time: '08:30',
          end_time: '10:00',
          subject: { id: 3, name: 'Maths', code: 'MATH101' },
          class_group: { id: 12, name: 'L1-INFO-A' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })
  uploadMyJustification.mockResolvedValue({ id: 50 })

  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: /justifier/i }))
  // Modal opens.
  expect(await screen.findByText(/justifier l'absence/i)).toBeInTheDocument()

  fireEvent.change(screen.getByPlaceholderText(/grippe/i), {
    target: { value: 'Certificat médical fourni.' },
  })
  const fileInput = document.querySelector('input[type="file"]')
  const file = new File(['fake-pdf'], 'cert.pdf', { type: 'application/pdf' })
  fireEvent.change(fileInput, { target: { files: [file] } })

  fireEvent.click(screen.getByRole('button', { name: /envoyer/i }))

  await waitFor(() => expect(uploadMyJustification).toHaveBeenCalledTimes(1))
  expect(uploadMyJustification).toHaveBeenCalledWith(3, expect.objectContaining({
    reason: 'Certificat médical fourni.',
    file,
  }))
})

test('rejected justification: shows Resoumettre button (not Justifier)', async () => {
  listMyAbsences.mockResolvedValue({
    data: [
      {
        id: 7,
        status: 'absent',
        justification: { id: 99, status: 'rejected' },
        course_session: {
          id: 700,
          session_date: '2026-04-25',
          start_time: '08:30',
          end_time: '10:00',
          subject: { id: 5, name: 'Maths', code: 'MATH101' },
          class_group: { id: 12, name: 'L1-INFO-A' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })

  renderPage()

  expect(await screen.findByText('Maths')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Justifier$/i })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Resoumettre/i })).toBeInTheDocument()
  // Status badge confirms it's the rejected one.
  expect(screen.getByText(/Rejetée/i)).toBeInTheDocument()
})

test('Resoumettre flow: deletes the rejected justification then uploads a new one', async () => {
  listMyAbsences.mockResolvedValue({
    data: [
      {
        id: 8,
        status: 'absent',
        justification: { id: 100, status: 'rejected' },
        course_session: {
          id: 800,
          session_date: '2026-04-30',
          start_time: '10:00',
          end_time: '11:30',
          subject: { id: 6, name: 'Anglais', code: 'ENG101' },
          class_group: { id: 13, name: 'L1-INFO-A' },
        },
      },
    ],
    meta: { current_page: 1, last_page: 1, total: 1, per_page: 15 },
  })
  deleteMyJustification.mockResolvedValue(undefined)
  uploadMyJustification.mockResolvedValue({ id: 200 })

  renderPage()

  fireEvent.click(await screen.findByRole('button', { name: /Resoumettre/i }))
  // Modal title adapts to "Resoumettre la justification".
  expect(await screen.findByText(/Resoumettre la justification/i)).toBeInTheDocument()
  // Amber notice block warns the previous one will be replaced.
  expect(screen.getByText(/justification précédente rejetée/i)).toBeInTheDocument()

  fireEvent.change(screen.getByPlaceholderText(/grippe/i), {
    target: { value: 'Nouveau certificat plus lisible.' },
  })
  const fileInput = document.querySelector('input[type="file"]')
  const file = new File(['v2'], 'cert-v2.pdf', { type: 'application/pdf' })
  fireEvent.change(fileInput, { target: { files: [file] } })

  fireEvent.click(screen.getByRole('button', { name: /envoyer/i }))

  // Both API calls fire in order: DELETE first, then POST.
  await waitFor(() => expect(deleteMyJustification).toHaveBeenCalledWith(100))
  await waitFor(() => expect(uploadMyJustification).toHaveBeenCalledTimes(1))
  expect(uploadMyJustification).toHaveBeenCalledWith(8, expect.objectContaining({
    reason: 'Nouveau certificat plus lisible.',
    file,
  }))
})
