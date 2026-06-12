export default function Table({ className = '', children }) {
  return (
    <div className={`overflow-x-auto bg-white border border-slate-200 rounded-lg ${className}`}>
      <table className="min-w-full text-sm">{children}</table>
    </div>
  )
}

export function THead({ children }) {
  return (
    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
      {children}
    </thead>
  )
}

export function TBody({ children }) {
  return <tbody className="divide-y divide-slate-200">{children}</tbody>
}

export function TR({ children, className = '' }) {
  return <tr className={`hover:bg-slate-50/60 ${className}`}>{children}</tr>
}

export function TH({ children, className = '' }) {
  return <th className={`px-4 py-3 font-medium ${className}`}>{children}</th>
}

export function TD({ children, className = '' }) {
  return <td className={`px-4 py-3 text-slate-700 align-top ${className}`}>{children}</td>
}
