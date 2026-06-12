import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  CartesianGrid,
} from 'recharts'
import { listClassGroups } from '../class-groups/api'
import { listCourseSessions } from '../course-sessions/api'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const PALETTE = ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444']

export function GroupsByDepartmentChart() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['class-groups', { perPage: 100, statsOnly: true }],
    queryFn: () => listClassGroups({ perPage: 100 }),
  })

  const slices = useMemo(() => {
    const groups = data?.data ?? []
    const counts = new Map()
    for (const g of groups) {
      const name = g.department?.name ?? 'Sans département'
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return Array.from(counts, ([name, value]) => ({ name, value }))
  }, [data])

  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Groupes par département
        </h3>
      </CardHeader>
      <CardBody>
        {isLoading && <LoadingBlock label="Chargement du graphique…" />}
        {error && <ErrorBlock />}
        {!isLoading && !error && slices.length === 0 && (
          <p className="text-center py-8 text-sm text-slate-500">Aucun groupe à afficher.</p>
        )}
        {!isLoading && !error && slices.length > 0 && (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                  stroke="none"
                >
                  {slices.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}
                  formatter={(value) => [`${value} groupe(s)`, '']}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

const DAY_LABELS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam']

export function SessionsByDayChart() {
  const today = new Date()
  const fourteenDaysLater = new Date(today)
  fourteenDaysLater.setDate(today.getDate() + 14)
  const fmt = (d) => d.toISOString().slice(0, 10)

  const { data, isLoading, error } = useQuery({
    queryKey: ['course-sessions', { from: fmt(today), to: fmt(fourteenDaysLater), statsOnly: true }],
    queryFn: () => listCourseSessions({ from: fmt(today), to: fmt(fourteenDaysLater), perPage: 100 }),
  })

  const series = useMemo(() => {
    const sessions = data?.data ?? []
    const counts = new Map()
    for (let i = 0; i < 14; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)
      const key = d.toISOString().slice(0, 10)
      counts.set(key, { date: key, label: `${DAY_LABELS[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}`, count: 0 })
    }
    for (const s of sessions) {
      const entry = counts.get(s.session_date)
      if (entry) entry.count += 1
    }
    return Array.from(counts.values())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const totalNext14 = series.reduce((acc, d) => acc + d.count, 0)

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Séances à venir (14 jours)
          </h3>
          {!isLoading && !error && (
            <span className="text-xs text-slate-500">{totalNext14} séance(s)</span>
          )}
        </div>
      </CardHeader>
      <CardBody>
        {isLoading && <LoadingBlock label="Chargement du graphique…" />}
        {error && <ErrorBlock />}
        {!isLoading && !error && (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ top: 10, right: 10, bottom: 5, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(14, 165, 233, 0.08)' }}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}
                  formatter={(value) => [`${value} séance(s)`, '']}
                />
                <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  )
}
