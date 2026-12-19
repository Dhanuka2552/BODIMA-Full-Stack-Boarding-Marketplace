import { startTransition, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { accountRequest, AuthError, authRequest, type Credentials, type Registration, type User } from './api'
import { AuthContext } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [sessionError, setSessionError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    authRequest('me').then(currentUser => {
      if (active) setUser(currentUser)
    }).catch((error: unknown) => {
      if (active) setSessionError(!(error instanceof AuthError && error.status === 401))
    }).finally(() => {
      if (active) setChecking(false)
    })
    return () => { active = false }
  }, [attempt])

  function refresh() {
    setChecking(true)
    setSessionError(false)
    setAttempt(current => current + 1)
  }

  async function login(credentials: Credentials) {
    setUser(await authRequest('login', credentials))
    setSessionError(false)
  }

  async function register(registration: Registration) {
    setUser(await authRequest('register', registration))
    setSessionError(false)
  }

  async function logout() {
    await authRequest('logout', {})
    startTransition(() => {
      setUser(null)
      navigate(import.meta.env.MODE === 'portfolio' ? '/login' : '/', { replace: true })
    })
  }

  async function updateProfile(profile: Pick<User, 'fullName' | 'email' | 'phone'> & { currentPassword?: string }) {
    const result = await accountRequest<{ user: User }>('tenant/profile', 'PATCH', profile)
    if (!result) throw new Error('The profile could not be loaded.')
    setUser(current => current?.id === result.user.id ? result.user : current)
  }

  return <AuthContext.Provider value={{ user, checking, sessionError, refresh, login, register, logout, updateProfile }}>{children}</AuthContext.Provider>
}
