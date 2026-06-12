import { useState, useCallback, createContext, useContext } from 'react'
import { AlertTriangle } from 'lucide-react'
import Modal from './Modal'
import Button from './Button'

const ConfirmContext = createContext(null)

export function ConfirmProvider({ children }) {
  const [state, setState] = useState({
    open: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    cancelLabel: 'Annuler',
    variant: 'danger',
    resolver: null,
  })

  const confirm = useCallback((opts) => {
    return new Promise((resolve) => {
      setState({
        open: true,
        title: opts.title ?? 'Confirmer',
        message: opts.message ?? 'Êtes-vous sûr de vouloir continuer ?',
        confirmLabel: opts.confirmLabel ?? 'Confirmer',
        cancelLabel: opts.cancelLabel ?? 'Annuler',
        variant: opts.variant ?? 'danger',
        resolver: resolve,
      })
    })
  }, [])

  const close = (result) => {
    state.resolver?.(result)
    setState((s) => ({ ...s, open: false, resolver: null }))
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal open={state.open} onClose={() => close(false)} size="sm">
        <div className="flex gap-3">
          <span className={`shrink-0 grid place-items-center w-10 h-10 rounded-full ${
            state.variant === 'danger' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
          }`}>
            <AlertTriangle size={20} />
          </span>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-slate-800">{state.title}</h3>
            <p className="text-sm text-slate-600 mt-1">{state.message}</p>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <Button variant="secondary" onClick={() => close(false)}>{state.cancelLabel}</Button>
          <Button variant={state.variant} onClick={() => close(true)}>{state.confirmLabel}</Button>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) {
    // Fallback for tests / standalone renders without provider — use native confirm.
    return (opts) =>
      Promise.resolve(
        typeof window !== 'undefined' && typeof window.confirm === 'function'
          ? window.confirm(opts?.message ?? 'Êtes-vous sûr ?')
          : false
      )
  }
  return ctx
}
