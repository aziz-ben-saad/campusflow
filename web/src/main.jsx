import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import './index.css'
import './i18n'
import App from './App.jsx'
import { AuthProvider } from './features/auth/AuthProvider.jsx'
import { ConfirmProvider } from './ui/ConfirmDialog.jsx'

const queryClient = new QueryClient()

// Register the service worker only in production builds (not Vite dev server,
// which would compete with HMR). The SW runs network-first for /api requests.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                fontSize: '14px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 6px 16px rgba(15, 23, 42, 0.08)',
              },
              success: { iconTheme: { primary: '#10b981', secondary: '#ecfdf5' } },
              error: { iconTheme: { primary: '#ef4444', secondary: '#fef2f2' }, duration: 5000 },
            }}
          />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
