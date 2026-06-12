export default function Card({ className = '', children, ...rest }) {
  return (
    <div
      className={`bg-white border border-slate-200/70 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className = '', children }) {
  return (
    <div className={`px-5 py-4 border-b border-slate-200/70 ${className}`}>
      {children}
    </div>
  )
}

export function CardBody({ className = '', children }) {
  return <div className={`p-5 ${className}`}>{children}</div>
}

export function CardFooter({ className = '', children }) {
  return (
    <div className={`px-5 py-3 border-t border-slate-200/70 bg-slate-50/60 rounded-b-xl ${className}`}>
      {children}
    </div>
  )
}
