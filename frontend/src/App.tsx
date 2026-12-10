import { ArrowRight, MapPin } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ListingResults } from './components/ListingResults'
import { MarketplaceSections } from './components/MarketplaceSections'
import { SearchForm } from './components/SearchForm'
import { locations } from './data/listings'
import { emptyFilters, filterCount, readSearchParams, searchParams, type Filters, type SearchState } from './data/search'
import { useProperties } from './data/useProperties'

export default function App({ favorites, toggleFavorite }: { favorites: string[]; toggleFavorite: (id: string) => void }) {
  const { search } = useLocation()
  const navigate = useNavigate()
  const applied = readSearchParams(new URLSearchParams(search))
  const [savedOnly, setSavedOnly] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [resetVersion, setResetVersion] = useState(0)
  const result = useProperties(applied, attempt)
  const formKey = searchParams({ filters: applied.filters, page: 1, sort: 'newest' }).toString()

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
    setSavedOnly(false)
    setAttempt(current => current + 1)
    move({ ...applied, filters, page: 1 })
  }

  function clearFilters() {
    setSavedOnly(false)
    setResetVersion(current => current + 1)
    move({ filters: emptyFilters, sort: 'newest', page: 1 })
  }

  return (
    <main id="main-content" tabIndex={-1}>
      <section className="hero-band" aria-labelledby="hero-heading">
        <div className="container-shell hero">
          <div className="hero-copy">
            <p className="hero-eyebrow"><MapPin size={15} aria-hidden="true" /> Boarding in Sri Lanka</p>
            <h1 id="hero-heading">Find your<br />second <span>home.</span></h1>
            <p className="mt-5 max-w-md text-base leading-7 text-muted">Explore affordable boarding near your university or workplace. Compare rooms, monthly rent and the amenities that matter to you.</p>
          </div>
          <div className="hero-photo">
            <img src="/images/hero.webp" alt="A warmly lit furnished bedroom" width="1200" height="800" fetchPriority="high" />
          </div>
          <SearchForm key={`${formKey}:${resetVersion}`} filters={applied.filters} onSearch={applyFilters} onClear={clearFilters} />
        </div>
      </section>

      <section className="container-shell location-section" aria-labelledby="locations-heading">
        <h2 className="section-title" id="locations-heading">Popular locations</h2>
        <p className="mt-2 text-sm text-muted">Explore boarding near campus, work and everyday essentials.</p>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
          {locations.map(location => (
            <li key={location}>
              <button className="location-button" type="button" onClick={() => applyFilters({ ...emptyFilters, location })}>
                <MapPin size={17} className="shrink-0 text-brand-accent" aria-hidden="true" />
                {location}
                <ArrowRight size={14} className="ml-auto shrink-0 text-brand-accent" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <ListingResults result={result} sort={applied.sort} favorites={favorites} savedOnly={savedOnly}
        canClear={filterCount(applied.filters) > 0 || applied.sort !== 'newest' || savedOnly}
        location={applied.filters.location} onSort={sort => move({ ...applied, sort, page: 1 }, false)}
        onSavedView={() => setSavedOnly(!savedOnly)} onFavorite={toggleFavorite} onClear={clearFilters}
        onPage={page => move({ ...applied, page })} onRetry={() => setAttempt(current => current + 1)} />
      <MarketplaceSections />
    </main>
  )
}
