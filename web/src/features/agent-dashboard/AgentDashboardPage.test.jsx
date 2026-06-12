import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import AgentDashboardPage from './AgentDashboardPage'

vi.mock('./api', () => ({
  getAgentDashboard: vi.fn(),
}))

vi.mock('../justifications/api', () => ({
  validateJustification: vi.fn(),
}))

vi.mock('../enrollments/api', () => ({
  updateEnrollment: vi.fn(),
}))

vi.mock('../../ui/toast', () => ({
  notifySuccess: vi.fn(),
  notifyError: vi.fn(),
}))

import { getAgentDashboard } from './api'
import { validateJustification } from '../justifications/api'
import { updateEnrollment } from '../enrollments/api'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AgentDashboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getAgentDashboard.mockReset()
  validateJustification.mockReset()
  updateEnrollment.mockReset()
})

test('renders KPIs and queue sections from the dashboard payload', async () => {
  getAgentDashboard.mockResolvedValueOnce({
    stats: {
      students_total: 42,
      pending_justifications: 7,
      enrollments_without_group: 3,
      upcoming_events: 2,
    },
    pending_justifications: [
      {
        id: 1,
        student_name: 'Imen Trabelsi',
        subject_name: 'Algorithmique',
        class_group_name: 'L1-INFO-A',
        session_date: '2026-04-30',
        reason: 'Certificat médical',
        has_file: true,
        created_at: '2026-05-01T10:00:00.000000Z',
      },
    ],
    enrollments_without_group: [
      {
        id: 50,
        student_id: 100,
        student_name: 'Mohamed Ben Ali',
        student_number: 'ETU-20260015',
        department_name: 'Informatique',
        specialty_name: null,
        level_name: 'L2',
        academic_year_name: '2025-2026',
        eligible_groups: [
          { id: 30, name: 'L2-INFO-A' },
          { id: 31, name: 'L2-INFO-B' },
        ],
      },
    ],
    upcoming_events: [
      {
        id: 9,
        title: 'Hackathon CampusFlow',
        starts_at: '2026-06-01T18:00:00.000000Z',
        location: 'Amphi A',
        capacity: 50,
        registrations_count: 20,
      },
    ],
  })

  renderPage()

  // KPIs
  expect(await screen.findByText('42')).toBeInTheDocument()
  expect(screen.getByText('7')).toBeInTheDocument()
  expect(screen.getByText('3')).toBeInTheDocument()
  expect(screen.getByText('2')).toBeInTheDocument()
  expect(screen.getByText(/Étudiants inscrits/i)).toBeInTheDocument()
  expect(screen.getByText(/Justifs en attente/i)).toBeInTheDocument()
  expect(screen.getByText(/Inscriptions sans groupe/i)).toBeInTheDocument()
  expect(screen.getByText(/Événements à venir/i)).toBeInTheDocument()

  // Queue items
  expect(screen.getByText('Imen Trabelsi')).toBeInTheDocument()
  expect(screen.getByText('Certificat médical')).toBeInTheDocument()
  expect(screen.getByText('Mohamed Ben Ali')).toBeInTheDocument()
  expect(screen.getByText('Hackathon CampusFlow')).toBeInTheDocument()
  expect(screen.getByText('20/50')).toBeInTheDocument()
})

test('clicking the inline Approuver button on a pending justification calls validateJustification', async () => {
  const { fireEvent, waitFor } = await import('@testing-library/react')
  getAgentDashboard.mockResolvedValueOnce({
    stats: { students_total: 1, pending_justifications: 1, enrollments_without_group: 0, upcoming_events: 0 },
    pending_justifications: [
      {
        id: 77,
        student_name: 'Imen Trabelsi',
        subject_name: 'Algorithmique',
        class_group_name: 'L1-INFO-A',
        session_date: '2026-04-30',
        reason: 'Médical',
        has_file: true,
        created_at: '2026-05-01T10:00:00.000000Z',
      },
    ],
    enrollments_without_group: [],
    upcoming_events: [],
  })
  validateJustification.mockResolvedValue({ id: 77, status: 'approved' })

  renderPage()

  await screen.findByText('Imen Trabelsi')
  fireEvent.click(screen.getByRole('button', { name: /^approuver$/i }))

  await waitFor(() => expect(validateJustification).toHaveBeenCalledTimes(1))
  expect(validateJustification).toHaveBeenCalledWith(77, {
    status: 'approved',
    validation_note: null,
  })
})

test('selecting a group + Affecter calls updateEnrollment with class_group_id', async () => {
  const { fireEvent, waitFor } = await import('@testing-library/react')
  getAgentDashboard.mockResolvedValueOnce({
    stats: { students_total: 1, pending_justifications: 0, enrollments_without_group: 1, upcoming_events: 0 },
    pending_justifications: [],
    enrollments_without_group: [
      {
        id: 88,
        student_id: 200,
        student_name: 'Sami Brahim',
        student_number: 'ETU-20260099',
        department_name: 'Informatique',
        specialty_name: null,
        level_name: 'L1',
        academic_year_name: '2025-2026',
        eligible_groups: [{ id: 12, name: 'L1-INFO-A' }, { id: 13, name: 'L1-INFO-B' }],
      },
    ],
    upcoming_events: [],
  })
  updateEnrollment.mockResolvedValue({ id: 88, class_group_id: 12 })

  renderPage()

  await screen.findByText('Sami Brahim')

  const select = screen.getByLabelText(/affecter un groupe à sami brahim/i)
  fireEvent.change(select, { target: { value: '12' } })
  fireEvent.click(screen.getByRole('button', { name: /^affecter$/i }))

  await waitFor(() => expect(updateEnrollment).toHaveBeenCalledTimes(1))
  expect(updateEnrollment).toHaveBeenCalledWith(88, { class_group_id: 12 })
})

test('shows a help message when no eligible group exists', async () => {
  getAgentDashboard.mockResolvedValueOnce({
    stats: { students_total: 1, pending_justifications: 0, enrollments_without_group: 1, upcoming_events: 0 },
    pending_justifications: [],
    enrollments_without_group: [
      {
        id: 90,
        student_id: 300,
        student_name: 'Sans Groupe',
        student_number: 'ETU-X',
        department_name: 'GC',
        specialty_name: null,
        level_name: 'L3',
        academic_year_name: '2025-2026',
        eligible_groups: [],
      },
    ],
    upcoming_events: [],
  })

  renderPage()

  await screen.findByText('Sans Groupe')
  expect(screen.getByText(/Aucun groupe — créer/i)).toBeInTheDocument()
  expect(screen.queryByLabelText(/affecter un groupe/i)).not.toBeInTheDocument()
})

test('shows empty messages when queues are empty', async () => {
  getAgentDashboard.mockResolvedValueOnce({
    stats: {
      students_total: 10,
      pending_justifications: 0,
      enrollments_without_group: 0,
      upcoming_events: 0,
    },
    pending_justifications: [],
    enrollments_without_group: [],
    upcoming_events: [],
  })

  renderPage()

  expect(await screen.findByText(/Aucune justification en attente/i)).toBeInTheDocument()
  expect(screen.getByText(/Toutes les inscriptions sont rattachées/i)).toBeInTheDocument()
  expect(screen.getByText(/Aucun événement publié à venir/i)).toBeInTheDocument()
})
