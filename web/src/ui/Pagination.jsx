import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Pagination({ meta, onPageChange }) {
  if (!meta || !meta.last_page || meta.last_page <= 1) return null

  const { current_page = 1, last_page = 1, total = 0, from, to } = meta

  const goTo = (p) => {
    if (p < 1 || p > last_page || p === current_page) return
    onPageChange?.(p)
  }

  const pages = visiblePages(current_page, last_page)

  return (
    <div className="flex items-center justify-between py-3 text-sm">
      <p className="text-slate-500">
        {total > 0 ? (
          <>
            <span className="font-medium text-slate-700">{from}–{to}</span>
            <span> sur </span>
            <span className="font-medium text-slate-700">{total}</span>
            <span> résultats</span>
          </>
        ) : (
          'Aucun résultat'
        )}
      </p>

      <nav className="inline-flex items-center gap-1" aria-label="Pagination">
        <button
          onClick={() => goTo(current_page - 1)}
          disabled={current_page === 1}
          className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Page précédente"
        >
          <ChevronLeft size={15} />
        </button>

        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`ellipsis-${i}`} className="px-2 text-slate-400 text-xs">…</span>
          ) : (
            <button
              key={p}
              onClick={() => goTo(p)}
              aria-current={p === current_page ? 'page' : undefined}
              className={
                p === current_page
                  ? 'min-w-[34px] h-[30px] px-2 rounded-md bg-slate-900 text-white text-sm font-medium'
                  : 'min-w-[34px] h-[30px] px-2 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm'
              }
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => goTo(current_page + 1)}
          disabled={current_page === last_page}
          className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
          aria-label="Page suivante"
        >
          <ChevronRight size={15} />
        </button>
      </nav>
    </div>
  )
}

function visiblePages(current, last) {
  const max = 5
  if (last <= max) return Array.from({ length: last }, (_, i) => i + 1)
  if (current <= 3) return [1, 2, 3, 4, '…', last]
  if (current >= last - 2) return [1, '…', last - 3, last - 2, last - 1, last]
  return [1, '…', current - 1, current, current + 1, '…', last]
}
