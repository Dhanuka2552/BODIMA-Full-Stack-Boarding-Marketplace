import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import App from './App'
import { AccountPage, RequireAuth } from './auth/AccountPage'
import { AuthPage } from './auth/AuthPage'
import { SiteFooter, SiteHeader } from './components/SiteChrome'
import { OwnerDashboard } from './owner/OwnerDashboard'

export function Site() {
  const [favorites, setFavorites] = useState<string[]>([])
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  function toggleFavorite(id: string) {
    setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  return (
    <>
      <SiteHeader key={pathname} />
      <Routes>
        <Route path="/" element={<App favorites={favorites} toggleFavorite={toggleFavorite} />} />
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" registration />} />
        <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
        <Route path="/owner" element={<RequireAuth role="property_owner"><OwnerDashboard /></RequireAuth>} />
        <Route path="*" element={<main id="main-content" tabIndex={-1} className="container-shell section-space"><h1 className="section-title">Page not found</h1><Link to="/" className="button button-outline mt-4">Back to home</Link></main>} />
      </Routes>
      <SiteFooter />
    </>
  )
}
