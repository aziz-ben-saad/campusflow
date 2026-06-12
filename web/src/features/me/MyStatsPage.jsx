import { useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  TrendingUp, TrendingDown, ListChecks, BarChart3, AlertCircle,
} from 'lucide-react'
import { getMyAbsenceStats } from './api'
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

function formatMonthLabel(key) {
  // key is YYYY-MM
  if (!/^\d{4}-\d{2}$/.test(key)) return key
  const [y, m] = key.split('-')
  const monthNames = ['Janv', 'Févr', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc']
  return `${monthNames[Number(m) - 1]} ${y}`
}

function KpiCard({ icon: Icon, label, value, accent }) {
  const palette = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    indigo: 'bg-brand-50 text-brand-700 border-brand-200',
    slate: 'bg-slate-50 text-slate-700 border-slate-200',
  }[accent ?? 'slate']
  return (
    <Card className={`${palette} border`}>
      <CardBody>
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-md bg-white/60"><Icon size={20} /></span>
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
  if (!total) return <div className="h-2 rounded bg-slate-100" />
  const presentPct = (row.present / total) * 100
  const latePct = (row.late / total) * 100
  const absentPct = (row.absent / total) * 100
  return (
    <div className="space-y-1">
      <div className="flex h-2 rounded overflow-hidden bg-slate-200">
        <div className="bg-emerald-500" style={{ width: `${presentPct}%` }} />
        <div className="bg-amber-400" style={{ width: `${latePct}%` }} />
        <div className="bg-red-500" style={{ width: `${absentPct}%` }} />
      </div>
      <div className="text-[10px] text-slate-500 flex gap-3">
        <span>P: {row.present}</span>
        <span>R: {row.late}</span>
        <span>A: {row.absent}</span>
      </div>
    </div>
  )
}

function MonthlyTrend({ items }) {
  if (!items || items.length === 0) return null
  const max = Math.max(...items.map((i) => i.total_marks), 1)
  return (
    <div className="flex items-end justify-between gap-2 h-32 mt-2">
      {items.map((row) => {
        const total = row.total_marks
        const heightPct = (total / max) * 100
        const presentPct = total > 0 ? (row.present + row.late) / total * 100 : 0
        const absentPct = total > 0 ? row.absent / total * 100 : 0
        return (
          <div key={row.key} className="flex-1 flex flex-col items-center justify-end">
            <div className="w-full flex flex-col-reverse rounded-t overflow-hidden" style={{ height: `${heightPct}%`, minHeight: '4px' }}>
              <div className="bg-red-500" style={{ height: `${absentPct}%` }} />
              <div className="bg-emerald-500" style={{ height: `${presentPct}%` }} />
            </div>
            <div className="text-[10px] mt-1 text-slate-500">{formatMonthLabel(row.key)}</div>
            <div className="text-[10px] text-slate-700 font-medium">{formatPercent(row.absence_rate)}</div>
          </div>
        )
      })}
    </div>
  )
}

export default function MyStatsPage() {
  const [filters, setFilters] = useState({ from: '', to: '', breakdown: 'subject' })

  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'stats', 'absences', filters],
    queryFn: () => getMyAbsenceStats({
      from: filters.from || undefined,
      to: filters.to || undefined,
      breakdown: filters.breakdown || undefined,
    }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  if (error?.response?.status === 404) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mes statistiques" />
        <EmptyState
          icon={AlertCircle}
          title="Vous n'avez pas de dossier étudiant."
          description="Cette page est réservée aux comptes étudiants."
        />
      </div>
    )
  }

  const totals = data?.totals
  const breakdown = data?.breakdown ?? []

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-5xl">
      <PageHeader
        title="Mes statistiques"
        description="Tableau de bord de vos présences. Données en cache 5 min."
      />

      <Card>
        <CardHeader>
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Filtres</h3>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Du">
              <Input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
            </Field>
            <Field label="Au">
              <Input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
            </Field>
            <Field label="Détail par">
              <Select value={filters.breakdown} onChange={(e) => setFilters((f) => ({ ...f, breakdown: e.target.value }))}>
                <option value="">Aucun</option>
                <option value="subject">Matière</option>
                <option value="month">Mois</option>
              </Select>
            </Field>
          </div>
        </CardBody>
      </Card>

      {isLoading && <LoadingBlock />}
      {error && error.response?.status !== 404 && <ErrorBlock />}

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
                  Détail par {filters.breakdown === 'subject' ? 'matière' : 'mois'}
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
              ) : filters.breakdown === 'month' ? (
                <CardBody>
                  <MonthlyTrend items={breakdown} />
                  <p className="text-xs text-slate-500 mt-3 italic">Pourcentage = taux d'absence du mois.</p>
                </CardBody>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Matière</TH>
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
              Calculé à {new Date(data.computed_at).toLocaleString('fr-FR')} (cache 5 min)
            </p>
          )}
        </>
      )}
    </div>
  )
}
