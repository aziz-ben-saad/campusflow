import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { BarChart3, TrendingDown, TrendingUp, ListChecks } from 'lucide-react'
import { getAbsenceStats } from './api'
import { listClassGroups } from '../class-groups/api'
import { listSubjects } from '../subjects/api'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Table, { THead, TBody, TR, TH, TD } from '../../ui/Table'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'
import { Field, Input, Select } from '../../ui/Field'

function formatPercent(rate) {
  if (rate === null || rate === undefined) return '—'
  return `${(rate * 100).toFixed(1)}%`
}

function KpiCard({ icon: Icon, label, value, accent = 'slate' }) {
  const palette = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    indigo: 'bg-brand-50 text-brand-700 border-brand-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
  }[accent]

  return (
    <Card className={palette + ' border'}>
      <CardBody>
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-md bg-white/60">
            <Icon size={20} />
          </span>
          <div>
            <div className="text-xs uppercase tracking-wider opacity-75">{label}</div>
            <div className="text-2xl font-bold mt-0.5">{value}</div>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

function BreakdownBar({ row }) {
  const total = row.total_marks
  if (!total) return null
  const absentPct = (row.absent / total) * 100
  const latePct = (row.late / total) * 100
  return (
    <div className="space-y-1">
      <div className="flex h-2 rounded overflow-hidden bg-slate-200">
        <div className="bg-emerald-500" style={{ width: `${(row.present / total) * 100}%` }} />
        <div className="bg-amber-400" style={{ width: `${latePct}%` }} />
        <div className="bg-red-500" style={{ width: `${absentPct}%` }} />
      </div>
      <div className="text-xs text-slate-500 flex gap-3">
        <span>P: {row.present}</span>
        <span>R: {row.late}</span>
        <span>A: {row.absent}</span>
      </div>
    </div>
  )
}

export default function AbsenceStatsPage() {
  const [filters, setFilters] = useState({
    class_group_id: '',
    subject_id: '',
    from: '',
    to: '',
    breakdown: 'group',
  })

  const groupsQuery = useQuery({
    queryKey: ['class-groups', 'all'],
    queryFn: () => listClassGroups({ perPage: 100 }),
  })
  const subjectsQuery = useQuery({
    queryKey: ['subjects', 'all'],
    queryFn: () => listSubjects({ perPage: 100 }),
  })

  const { data, isLoading, error, isFetching } = useQuery({
    queryKey: ['stats', 'absences', filters],
    queryFn: () => getAbsenceStats({
      classGroupId: filters.class_group_id || undefined,
      subjectId: filters.subject_id || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      breakdown: filters.breakdown || undefined,
    }),
    placeholderData: keepPreviousData,
  })

  const totals = data?.totals
  const breakdown = data?.breakdown ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Statistiques absences"
        description="Tableau de bord des absences. Données mises en cache 5 min côté serveur."
      />

      <Card>
        <CardHeader>
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Filtres</h3>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Field label="Groupe">
              <Select
                value={filters.class_group_id}
                onChange={(e) => setFilters((f) => ({ ...f, class_group_id: e.target.value }))}
              >
                <option value="">Tous</option>
                {(groupsQuery.data?.data ?? []).map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Matière">
              <Select
                value={filters.subject_id}
                onChange={(e) => setFilters((f) => ({ ...f, subject_id: e.target.value }))}
              >
                <option value="">Toutes</option>
                {(subjectsQuery.data?.data ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Du">
              <Input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
            </Field>
            <Field label="Au">
              <Input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
            </Field>
            <Field label="Détail par">
              <Select value={filters.breakdown} onChange={(e) => setFilters((f) => ({ ...f, breakdown: e.target.value }))}>
                <option value="">Aucun</option>
                <option value="group">Groupe</option>
                <option value="student">Étudiant</option>
                <option value="subject">Matière</option>
              </Select>
            </Field>
          </div>
        </CardBody>
      </Card>

      {isLoading && <LoadingBlock />}
      {error && <ErrorBlock />}

      {!isLoading && !error && totals && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <KpiCard icon={TrendingUp} label="Taux de présence" value={formatPercent(totals.attendance_rate)} accent="emerald" />
            <KpiCard icon={TrendingDown} label="Taux d'absence" value={formatPercent(totals.absence_rate)} accent="red" />
            <KpiCard icon={ListChecks} label="Pointages totaux" value={totals.total_marks} accent="indigo" />
          </section>

          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            <Card><CardBody><div className="text-xs text-slate-500 uppercase">Présents</div><div className="text-xl font-bold text-emerald-600">{totals.present}</div></CardBody></Card>
            <Card><CardBody><div className="text-xs text-slate-500 uppercase">Retards</div><div className="text-xl font-bold text-amber-600">{totals.late}</div></CardBody></Card>
            <Card><CardBody><div className="text-xs text-slate-500 uppercase">Absents</div><div className="text-xl font-bold text-red-600">{totals.absent}</div></CardBody></Card>
            <Card><CardBody><div className="text-xs text-slate-500 uppercase">Total</div><div className="text-xl font-bold text-slate-700">{totals.total_marks}</div></CardBody></Card>
          </section>

          {filters.breakdown && (
            <Card>
              <CardHeader>
                <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">
                  Détail par {filters.breakdown === 'group' ? 'groupe' : filters.breakdown === 'student' ? 'étudiant' : 'matière'}
                </h3>
              </CardHeader>
              {breakdown.length === 0 ? (
                <CardBody>
                  <EmptyState
                    icon={BarChart3}
                    title="Aucune donnée."
                    description="Aucun pointage trouvé pour les filtres sélectionnés."
                  />
                </CardBody>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Libellé</TH>
                      <TH className="text-right">Présence</TH>
                      <TH className="text-right">Absence</TH>
                      <TH className="text-right">Total</TH>
                      <TH className="w-1/3">Répartition</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {breakdown.map((row) => (
                      <TR key={row.key}>
                        <TD className="font-medium text-slate-800">{row.label}</TD>
                        <TD className="text-right">
                          <Badge tone="emerald">{formatPercent(row.attendance_rate)}</Badge>
                        </TD>
                        <TD className="text-right">
                          <Badge tone={row.absence_rate >= 0.3 ? 'red' : 'amber'}>{formatPercent(row.absence_rate)}</Badge>
                        </TD>
                        <TD className="text-right text-slate-600">{row.total_marks}</TD>
                        <TD>
                          <BreakdownBar row={row} />
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              )}
            </Card>
          )}

          {data?.computed_at && (
            <p className="text-xs text-slate-400 text-right">
              Calculé à {new Date(data.computed_at).toLocaleString('fr-FR')} (cache 5 min) · {isFetching && 'mise à jour…'}
            </p>
          )}
        </>
      )}
    </div>
  )
}
