import { createRoot } from 'react-dom/client'
import { useEffect } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { House } from 'lucide-react'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './styles.css'
import './premium.css'
import App from './App'
import { ListingCard } from './components/ListingCard'
import { rooms } from './data/demo'

function Details() {
  const { id } = useParams()
  const room = rooms.find(item => item._id === id)
  const { search } = useLocation()
  useEffect(() => {
    document.getElementById('main-content')?.focus()
    window.scrollTo(0, 0)
  }, [id])
  return (
    <main className="premium-home" id="main-content" tabIndex={-1}>
      <div className="container-shell section-space">
        <Link className="font-semibold text-brand-dark underline" to={'/' + search + '#boardings'}>Back to listings</Link>
        <h1 className="section-title my-6">{room?.title ?? 'Room not found'}</h1>
        {room && <div className="grid items-start gap-8 md:grid-cols-2">
          <ListingCard listing={room} detail />
          <div className="info-card">
            <h2 className="text-xl font-semibold">About this room</h2>
            <p className="my-4">{room.description}</p>
            <p>Security deposit <strong>LKR {room.securityDeposit.toLocaleString('en-LK')}</strong></p>
            <p className="mt-6 text-sm text-muted">This room is fictional. Booking and messaging are disabled.</p>
          </div>
        </div>}
      </div>
    </main>
  )
}

function Demo() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (pathname === '/' && hash === '#boardings') document.getElementById('boardings')?.scrollIntoView()
  }, [pathname, hash])
  return <>
    <header className="premium-header">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="container-shell header-inner">
        <Link className="site-brand inline-flex items-center gap-2.5 text-xl font-bold tracking-tight" to="/">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-dark text-white"><House size={20} aria-hidden="true" /></span>
          BODIMA
        </Link>
        <span className="text-right text-xs font-semibold text-brand-dark">Read-only demo</span>
      </div>
    </header>
    <Routes>
      <Route path="/" element={<App />} />
      <Route path="/properties/:id" element={<Details />} />
    </Routes>
    <footer className="premium-footer"><div className="container-shell py-8">BODIMA &middot; Find your second home.</div></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter basename="/demo"><Demo /></BrowserRouter>)
