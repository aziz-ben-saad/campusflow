import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import MyTeacherDossierPage from './MyTeacherDossierPage'
import { getMyTeacher } from './teacherApi'

vi.mock('./teacherApi', () => ({
  getMyTeacher: vi.fn(),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <MyTeacherDossierPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => getMyTeacher.mockReset())

const FIXTURE = {
  user: { id: 7, name: 'Anis Hamdi', email: 'anis@x' },
  subjects: [
    { id: 10, name: 'Algorithmique', code: 'ALGO101', department: { name: 'Informatique' }, level: { name: 'L1' } },
    { id: 11, name: 'Bases de données', code: 'BD201', department: { name: 'Informatique' }, level: { name: 'L2' } },
  ],
  head_of_classes: [
    { id: 100, name: 'L1-INFO-A', specialty: null, level: { name: 'L1' }, academic_year: { name: '2025-2026' } },
  ],
  head_of_specialties: [
    { id: 200, name: 'Génie Logiciel', code: 'GL', department: { name: 'Informatique' } },
  ],
  teaching_in_classes: [
    {
      id: 300,
      name: 'L2-INFO-B',
      specialty: { name: 'Génie Logiciel' },
      level: { name: 'L2' },
      academic_year: { name: '2025-2026' },
      subjects: [{ id: 10, name: 'Algorithmique', code: 'ALGO101' }],
    },
  ],
  stats: {
    subjects_count: 2,
    classes_headed_count: 1,
    specialties_headed_count: 1,
    teaching_classes_count: 1,
    sessions_ahead: 5,
    sessions_total: 12,
  },
  next_sessions: [
    {
      id: 1,
      subject: { name: 'Algorithmique' },
      class_group: { name: 'L1-INFO-A' },
      session_date: '2026-09-15',
      start_time: '08:30',
      end_time: '10:00',
      room: 'A12',
    },
  ],
}

test('renders the teacher profile, stats, subjects, classes and next session', async () => {
  getMyTeacher.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText('Anis Hamdi')).toBeInTheDocument()
  expect(screen.getByText('anis@x')).toBeInTheDocument()
  // "Algorithmique" appears in the subject row AND in the next-session preview.
  expect(screen.getAllByText('Algorithmique').length).toBeGreaterThanOrEqual(1)
  // ALGO101 appears in "Mes matières" (code) AND in the "Classes où j'enseigne" badge.
  expect(screen.getAllByText('ALGO101').length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText('Bases de données')).toBeInTheDocument()
  // Class titulaire row — same name shown in next-session badge too.
  expect(screen.getAllByText('L1-INFO-A').length).toBeGreaterThanOrEqual(1)
  // "Génie Logiciel" appears in head_of_specialties AND in teaching_in_classes' specialty badge.
  expect(screen.getAllByText('Génie Logiciel').length).toBeGreaterThanOrEqual(1)
  // Stats numbers — 5 sessions ahead, 2 subjects.
  expect(screen.getByText('5')).toBeInTheDocument()
  // The "Voir tout" link points at /me/sessions.
  expect(screen.getByRole('link', { name: /Voir tout/ })).toHaveAttribute('href', '/me/sessions')
})

test('renders the "Classes où j\'enseigne" section with class name and subjects', async () => {
  getMyTeacher.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText(/Classes où j'enseigne/)).toBeInTheDocument()
  expect(screen.getByText('L2-INFO-B')).toBeInTheDocument()
})

test('renders empty states when nothing is assigned', async () => {
  getMyTeacher.mockResolvedValue({
    user: { id: 7, name: 'Solo', email: 'solo@x' },
    subjects: [],
    head_of_classes: [],
    head_of_specialties: [],
    teaching_in_classes: [],
    stats: { subjects_count: 0, classes_headed_count: 0, specialties_headed_count: 0, teaching_classes_count: 0, sessions_ahead: 0, sessions_total: 0 },
    next_sessions: [],
  })
  renderPage()

  expect(await screen.findByText('Solo')).toBeInTheDocument()
  expect(screen.getByText(/Aucune matière ne vous a été attribuée/)).toBeInTheDocument()
  expect(screen.getByText(/Vous n'êtes titulaire d'aucune classe/)).toBeInTheDocument()
  expect(screen.getByText(/Aucune séance à venir\./)).toBeInTheDocument()
})
