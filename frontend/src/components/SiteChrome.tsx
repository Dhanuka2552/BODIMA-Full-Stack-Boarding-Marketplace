import { ArrowUpRight, Bell, ChevronDown, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { roleLabels, type User } from '../auth/api'
import { NotificationBell } from '../communication/Notifications'

const links = [
  ['/', 'Home'],
  ['/#boardings', 'Find Boarding'],
  ['/#how-it-works', 'How It Works'],
] as const

const homeLinks = [
  ['/', 'Home'],
  ['/#boardings', 'Browse Boardings'],
  ['/#how-it-works', 'About'],
  ['/support', 'Contact'],
] as const

function homeSection(url: string, search: string) {
  return url.startsWith('/#') ? `/${search}${url.slice(1)}` : url
}

function Brand() {
  return (
    <Link className="site-brand inline-flex items-center gap-2.5 text-xl font-bold tracking-tight" to="/">
      <svg aria-hidden="true" viewBox="0 0 60 56" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round">
        <path d="M2 29 30 3l28 26M7 25v27h15V34h16v18h15V25M43 15V9h5v11" />
      </svg>
      Bodima
    </Link>
  )
}

function HomepageAccount({ user, leaving, onLogout, onNavigate }: {
  user: User; leaving: boolean; onLogout: () => void; onNavigate: () => void
}) {
  const initials = user.fullName.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase()
  const dashboard = user.role === 'tenant' ? '/tenant' : user.role === 'property_owner' ? '/owner' : '/admin'

  return <details className="premium-account" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
  }} onKeyDown={event => {
    if (event.key !== 'Escape' || !event.currentTarget.open) return
    event.stopPropagation()
    event.currentTarget.open = false
    event.currentTarget.querySelector('summary')?.focus()
  }} onClick={event => {
    if (!(event.target instanceof Element) || !event.target.closest('a')) return
    event.currentTarget.open = false
    onNavigate()
  }}>
    <summary aria-label="Account menu">
      <span aria-hidden="true" className="premium-avatar">{initials}</span>
      <span className="premium-account-name">{user.fullName.trim().split(/\s+/)[0]}</span>
      <ChevronDown size={15} aria-hidden="true" />
    </summary>
    <div className="premium-account-panel">
      <p className="premium-account-role">{roleLabels[user.role]}</p>
      <NavLink className="route-tab" to={dashboard}>My dashboard</NavLink>
      <NavLink className="route-tab" to="/account" end>My account</NavLink>
      {user.role !== 'admin' && <NavLink className="route-tab" to="/messages">Messages</NavLink>}
      <button type="button" disabled={leaving} onClick={onLogout}>{leaving ? 'Logging out…' : 'Log out'}</button>
    </div>
  </details>
}

export function SiteHeader() {
  const { pathname, search, hash } = useLocation()
  const homepage = pathname === '/'
  const homeSearch = homepage ? search : ''
  const [menu, setMenu] = useState({ pathname, open: false })
  if (menu.pathname !== pathname) setMenu({ pathname, open: false })
  const open = menu.pathname === pathname && menu.open
  const setOpen = (value: boolean) => setMenu({ pathname, open: value })
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  const { user, checking, logout } = useAuth()
  const currentSection = homepage ? `/${hash === '#search' ? '#boardings' : hash}` :
    /^\/properties\/[^/]+\/?$/.test(pathname) ? '/#boardings' : undefined

  async function signOut() {
    setLeaving(true)
    setError('')
    try {
      await logout()
      setOpen(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to log out. Please try again.')
    } finally {
      setLeaving(false)
    }
  }

  return (
    <header className={homepage ? 'premium-header' : 'border-b border-line bg-white'} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false)
        document.getElementById('menu-toggle')?.focus()
      }
    }}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="container-shell header-inner">
        <Brand />
        <div className="premium-nav-toggle flex shrink-0 items-center gap-3">
          {user && !homepage && <NotificationBell />}
          <button id="menu-toggle" type="button" className="menu-toggle" aria-expanded={open} aria-controls="main-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <nav id="main-navigation" aria-label="Main navigation" className={open ? 'main-nav is-open' : 'main-nav'}>
          <div className="nav-links">
            {(homepage ? homeLinks : links).map(([url, label]) => <Link key={url} className="route-tab"
              aria-current={currentSection === url ? 'location' : undefined}
              to={homeSection(url, homeSearch)} onClick={() => setOpen(false)}>{label}</Link>)}
          </div>
          <div className="nav-actions">
            {homepage ? (
              user ? <HomepageAccount user={user} leaving={leaving} onLogout={() => void signOut()} onNavigate={() => setOpen(false)} /> :
                !checking && <>
                  <Link className="guest-bell" to="/notifications" aria-label="Notifications"><Bell /></Link>
                  <NavLink className="premium-login" to="/login" end onClick={() => setOpen(false)}>
                    <svg aria-hidden="true" viewBox="0 0 32 32">
                      <circle cx="16" cy="16" r="15" />
                      <circle cx="16" cy="11.5" r="5" fill="white" />
                      <path d="M7 24C7 16 25 16 25 24Q16 29 7 24" fill="white" />
                    </svg><span className="lg:sr-only">Log in</span>
                  </NavLink>
                  <Link className="button button-primary lg:hidden" to="/register" onClick={() => setOpen(false)}>Sign up</Link>
                </>
            ) : <>{user ? (
              <>
                <NavLink className="route-tab" to={user.role === 'tenant' ? '/tenant' : '/account'} end
                  onClick={() => setOpen(false)}>My Account</NavLink>
                <button className="min-h-11 hover:underline disabled:opacity-60" type="button" onClick={() => void signOut()} disabled={leaving}>{leaving ? 'Logging out…' : 'Log out'}</button>
              </>
            ) : !checking && <NavLink className="route-tab" to="/login" end onClick={() => setOpen(false)}>Login</NavLink>}
            {user?.role === 'admin' || user?.role === 'property_owner' ? <NavLink className="button button-outline route-tab" to={user.role === 'admin' ? '/admin' : '/owner'} onClick={() => setOpen(false)}>
              {user?.role === 'admin' ? 'Admin dashboard' : user?.role === 'property_owner' ? 'Owner dashboard' : 'List Your Property'} <ArrowUpRight size={16} aria-hidden="true" />
            </NavLink> : <Link className="button button-outline route-tab" to={homeSection('/#owners', homeSearch)} onClick={() => setOpen(false)}>
              List Your Property <ArrowUpRight size={16} aria-hidden="true" />
            </Link>}</>}
          </div>
        </nav>
        {homepage && user && <div className="premium-bell"><NotificationBell /></div>}
      </div>
      {error && <p className="container-shell pb-3 text-sm text-red-800" role="alert">{error}</p>}
    </header>
  )
}

export function SiteFooter() {
  const { pathname, search } = useLocation()
  const homepage = pathname === '/'
  if (homepage) return <footer className="premium-footer">
    <div className="container-shell">
      <div className="premium-footer-grid">
        <div className="premium-footer-brand">
          <Brand />
          <p>Find your second home.</p>
        </div>
        <nav aria-label="Explore BODIMA">
          <h2>Explore</h2>
          <Link to={homeSection('/#boardings', search)}>Find boarding</Link>
          <Link to={homeSection('/#how-it-works', search)}>How it works</Link>
        </nav>
        <nav aria-label="Owner links">
          <h2>For owners</h2>
          <Link to={homeSection('/#owners', search)}>List a property</Link>
          <Link to="/owner">Owner dashboard</Link>
        </nav>
        <nav aria-label="Account links">
          <h2>Account</h2>
          <Link to="/account">Your BODIMA account</Link>
          <Link to="/notifications">Notifications</Link>
          <Link to="/support">Support and reports</Link>
          <Link to="/policies">Policies and guidelines</Link>
        </nav>
      </div>
      <p className="premium-footer-bottom">BODIMA · Sri Lanka</p>
    </div>
  </footer>
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-shell py-10">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr]">
          <div><Brand /><p className="mt-3 text-sm text-muted">Find your second home.</p></div>
          <nav aria-label="Footer navigation">
            <h2 className="mb-3 font-semibold">Explore</h2>
            <ul className="grid gap-2 text-sm text-muted">
              {links.map(([url, label]) => <li key={url}><Link className="hover:underline" to={url}>{label}</Link></li>)}
              <li><Link className="hover:underline" to="/#owners">For property owners</Link></li>
            </ul>
          </nav>
          <div className="grid content-start gap-2 text-sm text-muted">
            <h2 className="font-semibold text-ink">Account &amp; contact</h2>
            <Link className="hover:underline" to="/account">Your BODIMA account</Link>
            <Link className="hover:underline" to="/support">Support and reports</Link>
            <Link className="hover:underline" to="/policies">Policies and guidelines</Link>
          </div>
        </div>
        <p className="mt-8 border-t border-line pt-5 text-xs text-muted">BODIMA · Sri Lanka</p>
      </div>
    </footer>
  )
}
