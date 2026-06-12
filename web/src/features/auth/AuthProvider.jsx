import { createContext, useContext } from 'react'
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import api from '../../lib/axios'

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext(null)

const ME_KEY = ['me']

export function AuthProvider({ children }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const meQuery = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        const res = await api.get('/api/me')
        return res.data.data
      } catch (err) {
        if (err?.response?.status === 401) return null
        throw err
      }
    },
    retry: false,
    staleTime: Infinity,
  })

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }) => {
      await api.get('/sanctum/csrf-cookie')
      const res = await api.post('/api/login', { email, password })
      return res.data.data
    },
    onSuccess: (authedUser) => {
      queryClient.setQueryData(ME_KEY, authedUser)
      navigate('/')
    },
  })

  const logoutMutation = useMutation({
    mutationFn: () => api.post('/api/logout'),
    onSuccess: () => {
      queryClient.setQueryData(ME_KEY, null)
      navigate('/login')
    },
  })

  const user = meQuery.data ?? null

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading: meQuery.isLoading,
    login: loginMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
