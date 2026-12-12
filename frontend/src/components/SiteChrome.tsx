import { ArrowUpRight, House, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/context'
import { NotificationBell } from '../communication/Notifications'

const links = [
  ['/', 'Home'],
  ['/#boardings', 'Find Boarding'],
  ['/#how-it-works', 'How It Works'],
] as const

function homeSection(url: string, search: string) {
  return url.startsWith('/#') ? `/${search}${url.slice(1)}` : url
}

function Brand() {
  return (
    <Link className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight" to="/">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-dark text-white"><House size={20} aria-hidden="true" /></span>
      BODIMA
    </Link>
  )
}

export function SiteHeader() {
  const { pathname, search } = useLocation()
  const homeSearch = pathname === '/' ? search : ''
  const [open, setOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  const { user, checking, logout } = useAuth()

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
    <header className="border-b border-line bg-white" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        setOpen(false)
        document.getElementById('menu-toggle')?.focus()
      }
    }}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="container-shell header-inner">
        <Brand />
        <div className="flex shrink-0 items-center gap-3">
          {user && <NotificationBell />}
          <button id="menu-toggle" type="button" className="menu-toggle" aria-expanded={open} aria-controls="main-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <nav id="main-navigation" aria-label="Main navigation" className={open ? 'main-nav is-open' : 'main-nav'}>
          <div className="nav-links">
            {links.map(([url, label]) => <Link key={url} to={homeSection(url, homeSearch)} onClick={() => setOpen(false)}>{label}</Link>)}
          </div>
          <div className="nav-actions">
            {user ? (
              <>
                <Link to={user.role === 'tenant' ? '/tenant' : '/account'} onClick={() => setOpen(false)}>My Account</Link>
                <button className="min-h-11 hover:underline disabled:opacity-60" type="button" onClick={() => void signOut()} disabled={leaving}>{leaving ? 'Logging out…' : 'Log out'}</button>
              </>
            ) : !checking && <Link to="/login" onClick={() => setOpen(false)}>Login</Link>}
            <Link className="button button-outline" to={user?.role === 'admin' ? '/admin' : user?.role === 'property_owner' ? '/owner' : homeSection('/#owners', homeSearch)} onClick={() => setOpen(false)}>
              {user?.role === 'admin' ? 'Admin dashboard' : user?.role === 'property_owner' ? 'Owner dashboard' : 'List Your Property'} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </nav>
      </div>
      {error && <p className="container-shell pb-3 text-sm text-red-800" role="alert">{error}</p>}
    </header>
  )
}

export function SiteFooter() {
  const { pathname, search } = useLocation()
  const homeSearch = pathname === '/' ? search : ''
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-shell py-10">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr]">
          <div><Brand /><p className="mt-3 text-sm text-muted">Find your second home.</p></div>
          <nav aria-label="Footer navigation">
            <h2 className="mb-3 font-semibold">Explore</h2>
            <ul className="grid gap-2 text-sm text-muted">
              {links.map(([url, label]) => <li key={url}><Link className="hover:underline" to={homeSection(url, homeSearch)}>{label}</Link></li>)}
              <li><Link className="hover:underline" to={homeSection('/#owners', homeSearch)}>For property owners</Link></li>
            </ul>
          </nav>
          <div className="grid content-start gap-2 text-sm text-muted">
            <h2 className="font-semibold text-ink">Account &amp; contact</h2>
            <Link className="hover:underline" to="/account">Your BODIMA account</Link>
            <p>Support email and phone details will be published at launch.</p>
          </div>
        </div>
        <p className="mt-8 border-t border-line pt-5 text-xs text-muted">BODIMA · Sri Lanka</p>
      </div>
    </footer>
  )
}
