import { createContext, useContext } from 'react'
import type { Credentials, Registration, User } from './api'

interface AuthContextValue {
  user: User | null
  checking: boolean
  sessionError: boolean
  refresh: () => void
  login: (credentials: Credentials) => Promise<void>
  register: (registration: Registration) => Promise<void>
  logout: () => Promise<void>
  updateProfile: (profile: Pick<User, 'fullName' | 'email' | 'phone'> & { currentPassword?: string }) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('Authentication context is unavailable.')
  return auth
}
