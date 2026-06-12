import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowLeft, Printer, Trophy } from 'lucide-react'
import { getMyBulletin } from './bulletinApi'
import { LoadingBlock, ErrorBlock } from '../../ui/Loading'

const TYPE_LABELS = {
  devoir: 'Devoir',
  examen: 'Examen',
  controle: 'Contrôle',
  tp: 'TP',
}

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

function format(value) {
  if (value === null || value === undefined || value === '') return '—'
  return value
}

export default function MyBulletinPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['me', 'bulletin'],
    queryFn: getMyBulletin,
    retry: false,
  })

  function print() {
    window.print()
  }

  if (isLoading) return <div className="p-6"><LoadingBlock /></div>
  if (error) {
    return (
      <div className="p-6 max-w-3xl space-y-4">
        <Link to="/me/grades" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 print:hidden">
          <ArrowLeft size={14} /> Retour aux notes
        </Link>
        <ErrorBlock />
      </div>
    )
  }

  const { student, enrollment, subjects, global_average_on_20: globalAvg } = data ?? {}

  return (
    <div className="bulletin-page">
      {/* Print-only stylesheet — only show what we need on paper. */}
      <style>{`
        @media print {
          @page { size: A4; margin: 1.5cm; }
          body { background: white; }
          .print\\:hidden { display: none !important; }
          .bulletin-page { padding: 0 !important; max-width: none !important; }
          .bulletin-card { box-shadow: none !important; border-color: #cbd5e1 !important; }
        }
      `}</style>

      <div className="p-6 lg:p-8 space-y-5 max-w-4xl mx-auto print:p-0">
        <div className="flex items-center justify-between print:hidden">
          <Link to="/me/grades" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
            <ArrowLeft size={14} /> Retour aux notes
          </Link>
          <button
            type="button"
            onClick={print}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            <Printer size={16} /> Imprimer / PDF
          </button>
        </div>

        {/* Bulletin sheet */}
        <article className="bulletin-card bg-white border border-slate-200 rounded-lg p-8 shadow-sm">
          {/* Header */}
          <header className="flex items-start justify-between gap-6 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-slate-500 text-xs uppercase tracking-wider font-semibold">
                <Trophy size={14} /> Relevé de notes
              </div>
              <h1 className="text-3xl font-bold text-slate-900 mt-1">Bulletin</h1>
              {enrollment?.academic_year && (
                <p className="text-sm text-slate-600 mt-1">Année académique <strong>{enrollment.academic_year}</strong></p>
              )}
            </div>
            <div className="text-right text-sm">
              <div className="font-bold text-slate-800 text-xl">CampusFlow</div>
              <div className="text-xs text-slate-500">PFE · Tac-Tic</div>
            </div>
          </header>

          {/* Identité */}
          <section className="grid grid-cols-2 gap-x-6 gap-y-2 mt-5 text-sm">
            <Info label="Étudiant" value={format(student?.name)} />
            <Info label="Numéro" value={format(student?.student_number)} />
            <Info label="CIN" value={format(student?.cin)} />
            <Info label="Né(e) le" value={formatDate(student?.birth_date)} />
            <Info label="Département" value={format(enrollment?.department)} />
            <Info label="Spécialité" value={format(enrollment?.specialty)} />
            <Info label="Niveau" value={format(enrollment?.level)} />
            <Info label="Groupe" value={format(enrollment?.class_group)} />
          </section>

          {/* Matières */}
          <section className="mt-6">
            <h2 className="font-semibold text-slate-800 mb-3">Détail des notes</h2>

            {subjects && subjects.length > 0 ? (
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 text-xs uppercase tracking-wider">
                    <th className="text-left py-2 px-3 font-semibold">Matière / Évaluation</th>
                    <th className="text-center py-2 px-3 font-semibold w-24">Type</th>
                    <th className="text-center py-2 px-3 font-semibold w-20">Note</th>
                    <th className="text-center py-2 px-3 font-semibold w-20">Sur</th>
                    <th className="text-center py-2 px-3 font-semibold w-28">Moyenne /20</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((s) => (
                    <SubjectRows key={s.subject_id} subject={s} />
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50">
                    <td colSpan={4} className="py-3 px-3 text-right font-semibold text-slate-800">
                      Moyenne générale
                    </td>
                    <td className="text-center py-3 px-3 font-bold text-lg text-slate-900">
                      {globalAvg !== null ? `${globalAvg} / 20` : '—'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <p className="text-sm italic text-slate-500 py-6 text-center">
                Aucune note publiée pour le moment.
              </p>
            )}
          </section>

          <footer className="mt-8 pt-4 border-t border-slate-200 text-xs text-slate-500 flex justify-between">
            <span>Document généré automatiquement par CampusFlow.</span>
            <span>{new Date().toLocaleString('fr-FR')}</span>
          </footer>
        </article>
      </div>
    </div>
  )
}

function Info({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 w-28 shrink-0">{label} :</span>
      <span className="text-slate-800 font-medium truncate">{value}</span>
    </div>
  )
}

function SubjectRows({ subject }) {
  const grades = subject.grades ?? []
  return (
    <>
      <tr className="border-b border-slate-100 bg-brand-50/40">
        <td colSpan={4} className="py-2 px-3 font-semibold text-slate-800">
          {subject.subject_name}
          {subject.subject_code && (
            <code className="ml-2 text-xs bg-white px-1.5 py-0.5 rounded text-slate-500 font-normal">
              {subject.subject_code}
            </code>
          )}
        </td>
        <td className="text-center py-2 px-3 font-semibold text-slate-800">
          {subject.average_on_20 !== null ? subject.average_on_20 : '—'}
        </td>
      </tr>
      {grades.map((g) => (
        <tr key={g.id} className="border-b border-slate-100 last:border-b-0">
          <td className="py-1.5 px-3 pl-6 text-slate-700">
            {g.title}
            {g.comment && <span className="block text-[11px] text-slate-500 italic mt-0.5">{g.comment}</span>}
          </td>
          <td className="text-center py-1.5 px-3 text-slate-600 text-xs">
            {TYPE_LABELS[g.type] ?? g.type}
          </td>
          <td className="text-center py-1.5 px-3 font-medium text-slate-800">
            {g.score !== null ? Number(g.score).toFixed(2) : '—'}
          </td>
          <td className="text-center py-1.5 px-3 text-slate-500">{Number(g.max_score)}</td>
          <td className="text-center py-1.5 px-3"></td>
        </tr>
      ))}
    </>
  )
}
