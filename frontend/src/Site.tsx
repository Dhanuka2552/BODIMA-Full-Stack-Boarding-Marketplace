import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import App from './App'
import { Policies } from './Policies'
import { CaseHistory, SupportPage } from './Support'
import { RecoveryPage } from './auth/Security'
import { AccountPage, RequireAuth } from './auth/AccountPage'
import { AuthPage } from './auth/AuthPage'
import { SiteFooter, SiteHeader } from './components/SiteChrome'
import { OwnerDashboard } from './owner/OwnerDashboard'
import { AdminDashboard, AdminOverview } from './admin/AdminDashboard'
import { AdminProperties, AdminUsers } from './admin/AdminLists'
import { AdminPropertyDetail } from './admin/AdminPropertyDetail'
import { useAuth } from './auth/context'
import { ActivityProvider } from './tenant/ActivityProvider'
import { TenantDashboard } from './tenant/TenantDashboard'
import { PropertyDetail } from './tenant/PropertyDetail'
import { MessagesPage } from './communication/Messages'
import { NotificationHistory, NotificationsProvider } from './communication/Notifications'

export function Site() {
  const { user } = useAuth()
  if (!user) return <SiteRoutes />
  return <NotificationsProvider key={user.id}>
    {user.role === 'tenant' ? <ActivityProvider><SiteRoutes /></ActivityProvider> : <SiteRoutes />}
  </NotificationsProvider>
}

const pageNames: Record<string, string> = {
  recovery: 'Password recovery', support: 'Support and reports', policies: 'Policies',
  terms: 'Terms and Conditions', privacy: 'Privacy Policy', guidelines: 'Community Guidelines',
  properties: 'Property details', login: 'Sign in', register: 'Create an account',
  account: 'My account', notifications: 'Notifications', messages: 'Messages',
  tenant: 'Tenant dashboard', owner: 'Owner dashboard', admin: 'Administration',
}

function SiteRoutes() {
  const { pathname, hash } = useLocation()
  const page = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (preference.matches || !page.current?.animate) return
    const animation = page.current.animate([
      { opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 300, easing: 'ease-out' })
    const respectMotion = (event: MediaQueryListEvent) => { if (event.matches) animation.cancel() }
    preference.addEventListener('change', respectMotion)
    return () => {
      animation.cancel()
      preference.removeEventListener('change', respectMotion)
    }
  }, [pathname])

  useEffect(() => {
    const section = pathname.split('/')[1].toLowerCase()
    const title = Object.hasOwn(pageNames, section) ? pageNames[section] : 'Page not found'
    document.title = pathname === '/' ? 'BODIMA | Find your second home.' : title + ' | BODIMA'
  }, [pathname])

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <>
      <SiteHeader />
      <div ref={page} className="route-content">
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/recovery" element={import.meta.env.MODE === 'portfolio' ? <AuthPage /> : <RecoveryPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/privacy" element={<Policies section="privacy" />} />
          <Route path="/terms" element={<Policies section="terms" />} />
          <Route path="/guidelines" element={<Policies section="guidelines" />} />
          <Route path="/properties/:id" element={<PropertyDetail key={pathname} />} />
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route path="/register" element={<AuthPage key="register" registration />} />
          <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
          <Route path="/notifications" element={<RequireAuth><NotificationHistory /></RequireAuth>} />
          <Route path="/messages/:id?" element={<RequireAuth><MessagesPage /></RequireAuth>} />
          <Route path="/tenant" element={<RequireAuth role="tenant"><TenantDashboard /></RequireAuth>} />
          <Route path="/owner" element={<RequireAuth role="property_owner"><OwnerDashboard /></RequireAuth>} />
          <Route path="/admin" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>}>
            <Route index element={<AdminOverview />} />
            <Route path="cases" element={<CaseHistory admin />} />
            <Route path="properties" element={<AdminProperties />} />
            <Route path="properties/:id" element={<AdminPropertyDetail />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
          <Route path="*" element={<main id="main-content" tabIndex={-1} className="container-shell section-space"><h1 className="section-title">Page not found</h1><Link to="/" className="button button-outline mt-4">Back to home</Link></main>} />
        </Routes>
      </div>
      <SiteFooter />
    </>
  )
}
