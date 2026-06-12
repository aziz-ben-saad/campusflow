import toast from 'react-hot-toast'

export function notifySuccess(message) {
  toast.success(message)
}

export function notifyError(error, fallback = 'Une erreur est survenue.') {
  const message = error?.response?.data?.message ?? fallback
  toast.error(message)
}

export { toast }
