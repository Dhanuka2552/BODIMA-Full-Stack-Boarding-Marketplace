import { ArrowRight, BedDouble, MapPin, Search, ShieldCheck, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { RoomGallery } from './components/RoomGallery'
import { HeroTypewriter } from './components/HeroTypewriter'
import { ListingResults } from './components/ListingResults'
import { MarketplaceSections } from './components/MarketplaceSections'
import { SearchForm } from './components/SearchForm'
import { locations } from './data/listings'
import { emptyFilters, filterCount, readSearchParams, searchParams, type Filters, type SearchState } from './data/search'
import { useProperties } from './data/useProperties'
import { portfolio, searchDemo } from './data/demo'

const useListings = portfolio ? searchDemo : useProperties

export default function App() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const applied = readSearchParams(new URLSearchParams(search))
  const [attempt, setAttempt] = useState(0)
  const [resetVersion, setResetVersion] = useState(0)
  const homepage = useRef<HTMLElement>(null)
  const result = useListings(applied, attempt)
  const formKey = searchParams({ filters: applied.filters, page: 1, sort: 'newest' }).toString()

  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        target.classList.add('premium-revealed')
        observer.unobserve(target)
      }
    }, { threshold: 0.08 })
    homepage.current?.querySelectorAll('[data-premium-reveal]').forEach(section => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  function move(next: SearchState, focusResults = true) {
    const query = searchParams(next).toString()
    navigate({ pathname: '/', search: query ? `?${query}` : '', hash: '#boardings' })
    if (focusResults) {
      const heading = document.getElementById('results-heading')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    }
  }

  function applyFilters(filters: Filters) {
    setAttempt(current => current + 1)
    move({ ...applied, filters, page: 1 })
  }

  function clearFilters() {
    setResetVersion(current => current + 1)
    move({ filters: emptyFilters, sort: 'newest', page: 1 })
  }

  return (
    <main id="main-content" ref={homepage} className="premium-home" tabIndex={-1}>
      <section className="premium-hero" aria-labelledby="hero-heading">
        <div className="container-shell">
          <div className="premium-hero-grid">
            <div className="premium-hero-copy">
              <HeroTypewriter />
              <p className="premium-hero-description">Discover comfortable, safe and affordable boarding houses near your university, workplace or preferred area.</p>
              <form className="premium-hero-actions" role="search" aria-label="Boarding location" key={formKey} onSubmit={event => {
                event.preventDefault()
                const location = String(new FormData(event.currentTarget).get('location')).trim()
                applyFilters({ ...applied.filters, location })
              }}>
                <MapPin aria-hidden="true" />
                <input name="location" aria-label="Enter a location" placeholder="Enter a location" defaultValue={applied.filters.location} maxLength={100} list="boarding-locations" />
                <span aria-hidden="true">Enter a location (e.g. Colombo, Kandy...)</span>
                <button aria-label="Search by location"><Search aria-hidden="true" /></button>
              </form>
              <ul className="room-benefits">
                <li><BedDouble aria-hidden="true" />Comfortable<br />Rooms</li>
                <li><ShieldCheck aria-hidden="true" />Safe &amp;<br />Secure</li>
                <li><Wallet aria-hidden="true" />Affordable<br />Prices</li>
              </ul>
            </div>
            <RoomGallery />
          </div>
          <SearchForm key={`${formKey}:${resetVersion}`} filters={applied.filters} onSearch={applyFilters} onClear={clearFilters} />
        </div>
      </section>

      <section className="container-shell location-section" data-premium-reveal aria-labelledby="locations-heading">
        <h2 className="section-title" id="locations-heading">Popular locations</h2>
        <p className="mt-2 text-sm text-muted">Explore boarding near campus, work and everyday essentials.</p>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
          {locations.map(location => (
            <li key={location}>
              <button className="location-button" type="button" onClick={() => applyFilters({ ...emptyFilters, location })}>
                <span className="premium-location-icon"><MapPin size={17} aria-hidden="true" /></span>
                {location}
                <ArrowRight size={14} className="ml-auto shrink-0 text-brand-accent" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ListingResults result={result} sort={applied.sort}
        canClear={filterCount(applied.filters) > 0 || applied.sort !== 'newest'}
        location={applied.filters.location} onSort={sort => move({ ...applied, sort, page: 1 }, false)}
        onClear={clearFilters}
        onPage={page => move({ ...applied, page })} onRetry={() => setAttempt(current => current + 1)} />
      <MarketplaceSections />
    </main>
  )
}
