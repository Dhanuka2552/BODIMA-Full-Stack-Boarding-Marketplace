import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './styles.css'
import './premium.css'
import { BrowserRouter, Link } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { useAuth } from './auth/context'
import { Site } from './Site'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename="/demo"><AuthProvider><DemoBar /><Site /></AuthProvider></BrowserRouter>
  </StrictMode>,
)

function DemoBar() {
  const { user, logout } = useAuth()
  return <aside className="demo-bar flex flex-wrap items-center justify-center gap-x-5 gap-y-1 bg-brand-dark px-4 py-2 text-center text-xs text-white">
    <span>Simulated demo &middot; Use fictional details only &middot; Refresh clears changes</span>
    {user ? <button className="underline" onClick={() => void logout()}>Switch role</button>
      : <Link className="underline" to="/login">Choose role</Link>}
    <button className="underline" onClick={() => window.location.replace('/demo/')}>Reset Demo</button>
  </aside>
}
