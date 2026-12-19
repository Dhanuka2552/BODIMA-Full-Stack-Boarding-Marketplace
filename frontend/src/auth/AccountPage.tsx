import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { roleLabels, type Role } from './api'
import { useAuth } from './context'
import { SecuritySettings } from './Security'

export function RequireAuth({ children, role }: { children: ReactNode; role?: Role }) {
  const auth = useAuth()
  const location = useLocation()

  if (auth.checking) return <AccountLayout><p role="status">Checking your session…</p></AccountLayout>
  if (auth.sessionError) return (
    <AccountLayout>
      <p role="alert">Your session could not be checked.</p>
      <button className="button button-outline mt-4" onClick={auth.refresh}>Try again</button>
    </AccountLayout>
  )
  if (!auth.user) return <Navigate to="/login" state={{ from: location.pathname + location.hash }} replace />
  if (role && role !== auth.user.role) return <Navigate to="/account" replace />
  return children
}

function AccountLayout({ children }: { children: ReactNode }) {
  return <main id="main-content" tabIndex={-1} className="bg-brand-background"><div className="container-shell section-space"><div className="auth-card mx-auto max-w-xl">{children}</div></div></main>
}

export function AccountPage() {
  const { user } = useAuth()
  if (!user) return null
  return (
    <AccountLayout>
      <h1 className="section-title">Your account</h1>
      <p className="mt-4 font-semibold">{user.fullName}</p>
      <p className="mt-1 break-all text-sm text-muted">{user.email}</p>
      <p className="mt-1 text-sm text-muted">{roleLabels[user.role]}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="button button-outline" to="/#boardings">Find Boarding</Link>
        {user.role === 'tenant' && <Link className="button button-primary" to="/tenant">Tenant dashboard</Link>}
        {user.role === 'property_owner' && <Link className="button button-primary" to="/owner">Owner dashboard</Link>}
        {user.role === 'admin' && <Link className="button button-primary" to="/admin">Admin dashboard</Link>}
      </div>
      {import.meta.env.MODE !== 'portfolio' && <SecuritySettings />}
    </AccountLayout>
  )
}
