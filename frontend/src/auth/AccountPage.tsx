import type { ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import type { Role } from './api'
import { useAuth } from './context'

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
  if (!auth.user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (role && role !== auth.user.role) return <Navigate to="/account" replace />
  return children
}

function AccountLayout({ children }: { children: ReactNode }) {
  return <main id="main-content" tabIndex={-1} className="bg-brand-background"><div className="container-shell section-space"><div className="auth-card mx-auto max-w-xl">{children}</div></div></main>
}

export function AccountPage({ owner = false }: { owner?: boolean }) {
  const { user } = useAuth()
  if (!user) return null
  return (
    <AccountLayout>
      <h1 className="section-title">{owner ? 'Property owner area' : 'Your account'}</h1>
      <p className="mt-4 font-semibold">{user.fullName}</p>
      <p className="mt-1 break-all text-sm text-muted">{user.email}</p>
      <p className="mt-1 text-sm text-muted">{user.role === 'tenant' ? 'Tenant' : 'Property owner'}</p>
      {owner && <p className="mt-4 text-sm text-muted">Property submissions are planned for a future phase.</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="button button-outline" to="/#boardings">Find Boarding</Link>
        {user.role === 'property_owner' && !owner && <Link className="button button-primary" to="/owner">Owner area</Link>}
        {owner && <Link className="button button-outline" to="/account">Your account</Link>}
      </div>
    </AccountLayout>
  )
}
