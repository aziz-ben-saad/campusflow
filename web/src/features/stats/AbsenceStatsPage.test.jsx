import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import AbsenceStatsPage from './AbsenceStatsPage'
import { getAbsenceStats } from './api'

vi.mock('./api', () => ({
  getAbsenceStats: vi.fn(),
}))
vi.mock('../class-groups/api', () => ({
  listClassGroups: vi.fn().mockResolvedValue({
    data: [{ id: 1, name: 'L1-INFO-A' }, { id: 2, name: 'L2-INFO-GL-A' }],
    meta: {},
  }),
}))
vi.mock('../subjects/api', () => ({
  listSubjects: vi.fn().mockResolvedValue({
    data: [{ id: 10, name: 'Algorithmique' }],
    meta: {},
  }),
}))

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <AbsenceStatsPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  getAbsenceStats.mockReset()
})

const FIXTURE = {
  filters: {
    class_group_id: null, student_id: null, subject_id: null,
    from: null, to: null, breakdown: 'group',
  },
  totals: {
    present: 50, absent: 10, late: 5, total_marks: 65,
    attendance_rate: 0.846, absence_rate: 0.154,
  },
  breakdown: [
    { key: 1, label: 'L1-INFO-A', present: 20, absent: 8, late: 2, total_marks: 30, attendance_rate: 0.733, absence_rate: 0.267 },
    { key: 2, label: 'L2-INFO-GL-A', present: 30, absent: 2, late: 3, total_marks: 35, attendance_rate: 0.943, absence_rate: 0.057 },
  ],
  computed_at: '2026-05-02T19:00:00Z',
}

test('renders KPI cards with totals (rates are unique percentage strings)', async () => {
  getAbsenceStats.mockResolvedValue(FIXTURE)
  renderPage()

  expect(await screen.findByText('Taux de présence')).toBeInTheDocument()
  expect(screen.getByText('84.6%')).toBeInTheDocument()
  expect(screen.getByText('15.4%')).toBeInTheDocument()
  // total_marks 65 appears twice (big card + sub-card) — verify at least once.
  expect(screen.getAllByText('65').length).toBeGreaterThanOrEqual(1)
})

test('renders breakdown table with both groups and unique rates', async () => {
  getAbsenceStats.mockResolvedValue(FIXTURE)
  renderPage()

  // L1-INFO-A appears in both the filter Select and the breakdown row.
  expect((await screen.findAllByText('L1-INFO-A')).length).toBeGreaterThanOrEqual(2)
  // Unique percentages confirm the breakdown rendering.
  expect(screen.getByText('26.7%')).toBeInTheDocument()
  expect(screen.getByText('5.7%')).toBeInTheDocument()
})

test('changing the group filter calls API with class_group_id', async () => {
  getAbsenceStats.mockResolvedValue(FIXTURE)
  renderPage()

  // Wait for the unique percentage to confirm the page rendered (avoids ambiguous text).
  await screen.findByText('26.7%')

  // The first combobox is the Groupe filter.
  const groupSelect = screen.getAllByRole('combobox')[0]
  fireEvent.change(groupSelect, { target: { value: '1' } })

  await waitFor(() => {
    const lastCall = getAbsenceStats.mock.calls.at(-1)?.[0]
    expect(lastCall?.classGroupId).toBe('1')
  })
})

test('changing breakdown to "Aucun" hides the breakdown table', async () => {
  getAbsenceStats
    .mockResolvedValueOnce(FIXTURE)
    .mockResolvedValueOnce({ ...FIXTURE, breakdown: null, filters: { ...FIXTURE.filters, breakdown: null } })

  renderPage()
  await screen.findByText('26.7%')

  // The card title is "Détail par groupe" — verify it's there first.
  expect(screen.getByText('Détail par groupe')).toBeInTheDocument()

  const allSelects = screen.getAllByRole('combobox')
  const breakdownSelect = allSelects[allSelects.length - 1]
  fireEvent.change(breakdownSelect, { target: { value: '' } })

  // After re-render with breakdown disabled, the card title disappears (the Field label "Détail par" stays).
  await waitFor(() => {
    expect(screen.queryByText('Détail par groupe')).not.toBeInTheDocument()
  })
})
