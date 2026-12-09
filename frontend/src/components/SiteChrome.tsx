import { ArrowUpRight, House, Menu, X } from 'lucide-react'
import { useState } from 'react'

const links = [
  ['#home', 'Home'],
  ['#boardings', 'Find Boarding'],
  ['#how-it-works', 'How It Works'],
] as const

function Brand() {
  return (
    <a className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight" href="#home">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-dark text-white"><House size={20} aria-hidden="true" /></span>
      BODIMA
    </a>
  )
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)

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
        <button id="menu-toggle" type="button" className="menu-toggle" aria-expanded={open} aria-controls="main-navigation" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}>
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <nav id="main-navigation" aria-label="Main navigation" className={open ? 'main-nav is-open' : 'main-nav'}>
          <div className="nav-links">
            {links.map(([url, label]) => <a key={url} href={url} onClick={() => setOpen(false)}>{label}</a>)}
          </div>
          <div className="nav-actions">
            <a href="#login" onClick={() => setOpen(false)}>Login</a>
            <a className="button button-outline" href="#owners" onClick={() => setOpen(false)}>List Your Property <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </nav>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-shell py-10">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr]">
          <div><Brand /><p className="mt-3 text-sm text-muted">Find your second home.</p></div>
          <nav aria-label="Footer navigation">
            <h2 className="mb-3 font-semibold">Explore</h2>
            <ul className="grid gap-2 text-sm text-muted">
              {links.map(([url, label]) => <li key={url}><a className="hover:underline" href={url}>{label}</a></li>)}
              <li><a className="hover:underline" href="#owners">For property owners</a></li>
            </ul>
          </nav>
          <div className="grid content-start gap-2 text-sm text-muted" id="login" tabIndex={-1}>
            <h2 className="font-semibold text-ink">Account &amp; contact</h2>
            <p>Login and account management are planned.</p>
            <p>Support email and phone details will be published at launch.</p>
          </div>
        </div>
        <p className="mt-8 border-t border-line pt-5 text-xs text-muted">BODIMA · Sri Lanka</p>
      </div>
    </footer>
  )
}
