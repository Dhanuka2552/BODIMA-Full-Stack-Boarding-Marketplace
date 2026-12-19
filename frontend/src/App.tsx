import { ArrowRight, MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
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
              <p className="premium-hero-label"><MapPin size={15} aria-hidden="true" /> Boarding in Sri Lanka</p>
              <HeroTypewriter />
              <p className="premium-hero-description">Find a place near your university or workplace. {portfolio ? 'Explore example rooms, rent and amenities in this read-only demo.' : 'Compare rooms, monthly rent and amenities, then talk directly with the owner.'}</p>
              <div className="premium-hero-actions">
                <Link to={{ search, hash: '#search' }} className="button button-primary"
                  onClick={() => document.getElementById('search')?.focus({ preventScroll: true })}>Start exploring <ArrowRight size={17} aria-hidden="true" /></Link>
                <Link to={{ search, hash: '#how-it-works' }} className="button button-outline">How it works</Link>
              </div>
            </div>
            <div className="premium-hero-photo">
              <img src={portfolio ? '/demo/images/hero.webp' : '/images/hero.webp'} alt="Illustrative furnished bedroom with a window overlooking the city" width="1200" height="1200" fetchPriority="high" />
            </div>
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
      {portfolio ? (
        <section className="container-shell section-space" id="how-it-works">
          <h2 className="section-title">How the demo works</h2>
          <p className="mt-3 text-muted">Choose a location, filter by rent or amenities, then open a room to compare details. All listings are fictional. Booking and messaging are disabled.</p>
        </section>
      ) : <MarketplaceSections />}
    </main>
  )
}
