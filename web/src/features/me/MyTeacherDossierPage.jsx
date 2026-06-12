import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  IdCard, GraduationCap, BookOpen, Users2, CalendarClock, Trophy, ArrowRight,
} from 'lucide-react'
import { getMyTeacher } from './teacherApi'
import PageHeader from '../../ui/PageHeader'
import Card, { CardBody, CardHeader } from '../../ui/Card'
import Badge from '../../ui/Badge'
import EmptyState from '../../ui/EmptyState'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export default function MyTeacherDossierPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'teacher'],
    queryFn: getMyTeacher,
    retry: false,
  })

  if (isLoading) return <div className="p-6 lg:p-8"><LoadingBlock /></div>
  if (error) {
    return (
      <div className="p-6 lg:p-8 max-w-3xl">
        <PageHeader title="Mon dossier" description="Aucun dossier enseignant n'est associé à votre compte." />
        <ErrorBlock />
      </div>
    )
  }

  const { user, subjects, head_of_classes, head_of_specialties, teaching_in_classes, stats, next_sessions } = data

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-6xl">
      <PageHeader
        title="Mon dossier"
        description="Synthèse des matières, classes et responsabilités qui vous sont confiées."
      />

      {/* Profile + KPIs */}
      <Card className="bg-gradient-to-br from-brand-50 to-brand-50 border-brand-100">
        <CardBody>
          <div className="flex items-start gap-4 flex-wrap">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 grid place-items-center text-white text-2xl font-bold shadow-md">
              {(user?.name ?? '?').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs uppercase tracking-wider font-bold text-brand-700">Profil enseignant</div>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5 truncate">{user?.name}</h2>
              <div className="text-sm text-slate-600 truncate">{user?.email}</div>
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full md:w-auto">
              <Stat icon={BookOpen} label="Matières" value={stats?.subjects_count ?? 0} tone="sky" />
              <Stat icon={Users2} label="Classes" value={stats?.classes_headed_count ?? 0} tone="emerald" />
              <Stat icon={Trophy} label="Spécialités" value={stats?.specialties_headed_count ?? 0} tone="amber" />
              <Stat icon={CalendarClock} label="À venir" value={stats?.sessions_ahead ?? 0} tone="indigo" />
            </dl>
          </div>
        </CardBody>
      </Card>

      {/* Subjects */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <BookOpen size={18} className="text-brand-600" /> Mes matières
            </h3>
            <Badge tone="sky">{subjects?.length ?? 0}</Badge>
          </div>
        </CardHeader>
        <CardBody>
          {(!subjects || subjects.length === 0) ? (
            <p className="text-sm italic text-slate-500">Aucune matière ne vous a été attribuée.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {subjects.map((s) => (
                <li key={s.id} className="py-2 flex items-center gap-3">
                  <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{s.code}</code>
                  <span className="font-medium text-slate-800">{s.name}</span>
                  {s.department?.name && <Badge tone="indigo">{s.department.name}</Badge>}
                  {s.level?.name && <Badge tone="slate">{s.level.name}</Badge>}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* Classes I'm titulaire of */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <Users2 size={18} className="text-emerald-600" /> Classes dont je suis titulaire
            </h3>
            <Badge tone="emerald">{head_of_classes?.length ?? 0}</Badge>
          </div>
        </CardHeader>
        <CardBody>
          {(!head_of_classes || head_of_classes.length === 0) ? (
            <p className="text-sm italic text-slate-500">Vous n'êtes titulaire d'aucune classe.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {head_of_classes.map((g) => (
                <li key={g.id} className="py-2 flex items-center gap-3 flex-wrap">
                  <span className="font-medium text-slate-800">{g.name}</span>
                  {g.specialty?.name && <Badge tone="fuchsia">{g.specialty.name}</Badge>}
                  {g.level?.name && <Badge tone="sky">{g.level.name}</Badge>}
                  {g.academic_year?.name && <span className="text-xs text-slate-500">· {g.academic_year.name}</span>}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* Classes where I teach (subjects I teach × class curriculum) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <Users2 size={18} className="text-brand-600" /> Classes où j'enseigne
            </h3>
            <Badge tone="sky">{teaching_in_classes?.length ?? 0}</Badge>
          </div>
        </CardHeader>
        <CardBody>
          {(!teaching_in_classes || teaching_in_classes.length === 0) ? (
            <p className="text-sm italic text-slate-500">
              Aucune classe ne suit vos matières pour le moment. L'admin peut affecter vos matières aux classes depuis la page Classes.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {teaching_in_classes.map((g) => (
                <li key={g.id} className="py-2.5 flex items-start gap-3 flex-wrap">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-800">{g.name}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap gap-1">
                      {g.specialty?.name && <Badge tone="fuchsia">{g.specialty.name}</Badge>}
                      {g.level?.name && <Badge tone="sky">{g.level.name}</Badge>}
                      {g.academic_year?.name && <span>· {g.academic_year.name}</span>}
                    </div>
                  </div>
                  {Array.isArray(g.subjects) && g.subjects.length > 0 && (
                    <div className="flex flex-wrap gap-1 max-w-md">
                      {g.subjects.map((s) => (
                        <Badge key={s.id} tone="indigo">{s.code ?? s.name}</Badge>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {/* Specialties I'm responsable of */}
      {head_of_specialties && head_of_specialties.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                <GraduationCap size={18} className="text-amber-600" /> Spécialités dont je suis responsable
              </h3>
              <Badge tone="amber">{head_of_specialties.length}</Badge>
            </div>
          </CardHeader>
          <CardBody>
            <ul className="divide-y divide-slate-100">
              {head_of_specialties.map((s) => (
                <li key={s.id} className="py-2 flex items-center gap-3">
                  <span className="font-medium text-slate-800">{s.name}</span>
                  {s.code && <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">{s.code}</code>}
                  {s.department?.name && <Badge tone="indigo">{s.department.name}</Badge>}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}

      {/* Next sessions preview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-800 flex items-center gap-2">
              <CalendarClock size={18} className="text-brand-600" /> Mes 3 prochaines séances
            </h3>
            <Link to="/me/sessions" className="text-xs text-brand-700 hover:underline inline-flex items-center gap-1">
              Voir tout <ArrowRight size={12} />
            </Link>
          </div>
        </CardHeader>
        <CardBody>
          {(!next_sessions || next_sessions.length === 0) ? (
            <EmptyState
              icon={IdCard}
              title="Aucune séance à venir."
              description="Aucune séance n'est planifiée pour vous dans les jours qui viennent."
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {next_sessions.map((s) => (
                <li key={s.id} className="py-2 flex items-center gap-3 flex-wrap">
                  <span className="font-medium text-slate-800">{s.subject?.name ?? '—'}</span>
                  {s.class_group?.name && <Badge tone="emerald">{s.class_group.name}</Badge>}
                  <span className="text-xs text-slate-500">
                    {formatDate(s.session_date)} · {s.start_time}–{s.end_time}
                  </span>
                  {s.room && <span className="text-xs text-slate-500">· {s.room}</span>}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

function Stat({ icon: Icon, label, value, tone }) {
  const tones = {
    sky: 'bg-brand-100 text-brand-700',
    emerald: 'bg-emerald-100 text-emerald-700',
    amber: 'bg-amber-100 text-amber-700',
    indigo: 'bg-brand-100 text-brand-700',
  }
  return (
    <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-white/70 border border-white">
      <span className={`grid place-items-center w-9 h-9 rounded-lg ${tones[tone] ?? tones.sky}`}>
        <Icon size={16} />
      </span>
      <div className="leading-tight">
        <div className="text-lg font-bold text-slate-900 tabular-nums">{value}</div>
        <div className="text-[11px] uppercase tracking-wider text-slate-500">{label}</div>
      </div>
    </div>
  )
}
