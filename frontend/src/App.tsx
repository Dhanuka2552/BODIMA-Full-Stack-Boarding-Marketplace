import { ArrowRight, Heart, MapPin, Search } from 'lucide-react'
import { useState } from 'react'
import { ListingCard } from './components/ListingCard'
import { MarketplaceSections } from './components/MarketplaceSections'
import { SearchForm } from './components/SearchForm'
import { SiteFooter, SiteHeader } from './components/SiteChrome'
import { emptyFilters, locations, type Filters } from './data/listings'
import { useProperties } from './data/useProperties'

export default function App() {
  const [draft, setDraft] = useState<Filters>(emptyFilters)
  const [applied, setApplied] = useState<Filters>(emptyFilters)
  const [favorites, setFavorites] = useState<string[]>([])
  const [savedOnly, setSavedOnly] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const request = useProperties(applied, attempt)
  const results = request.status === 'success'
    ? request.listings.filter(listing => !savedOnly || favorites.includes(listing._id))
    : []
  const hasFilters = Object.values(applied).some(Boolean)

  function applyFilters(filters: Filters) {
    setDraft(filters)
    setApplied(filters)
    setAttempt(current => current + 1)
    setSavedOnly(false)
    const heading = document.getElementById('results-heading')
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'start' })
  }

  function toggleFavorite(id: string) {
    setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
  }

  return (
    <div id="home">
      <SiteHeader />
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
            <SearchForm filters={draft} onChange={setDraft} onSearch={() => applyFilters(draft)} />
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

        <section className="container-shell section-space border-t border-line" id="boardings" aria-labelledby="results-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="section-title" id="results-heading" tabIndex={-1}>Featured boardings</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">Explore available rooms. Listings marked as demo use illustrative photos and prices.</p>
            </div>
            <button className="button button-outline" type="button" aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
              <Heart size={17} fill={savedOnly ? 'currentColor' : 'none'} aria-hidden="true" /> Saved ({favorites.length})
            </button>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <p role="status">
              {request.status === 'loading' && 'Loading listings…'}
              {request.status === 'success' && `${results.length} ${savedOnly ? 'saved ' : ''}${results.length === 1 ? 'listing' : 'listings'}${applied.location ? ` in ${applied.location}` : ''}`}
            </p>
            {(hasFilters || savedOnly) && <button className="font-semibold text-brand-accent underline underline-offset-4" type="button" onClick={() => applyFilters(emptyFilters)}>Show all listings</button>}
          </div>
          {request.status === 'error' && (
            <div className="mt-4 rounded-2xl border border-line bg-brand-background p-8 text-center">
              <p role="alert" className="font-semibold">Listings couldn’t load. Please try again.</p>
              <button className="button button-outline mt-4" type="button" onClick={() => setAttempt(current => current + 1)}>Try again</button>
            </div>
          )}
          {request.status === 'success' && (results.length ? (
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {results.map(listing => <ListingCard listing={listing} key={listing._id} favorite={favorites.includes(listing._id)} onToggle={() => toggleFavorite(listing._id)} />)}
            </div>
          ) : (
            <div className="mt-4 rounded-2xl border border-line bg-brand-background p-8 text-center">
              <Search className="mx-auto text-brand-accent" aria-hidden="true" />
              <p className="mt-3 font-semibold">{savedOnly ? 'No saved rooms in this view' : 'No rooms match your search'}</p>
              <p className="mt-2 text-sm text-muted">{savedOnly ? 'Use the heart on any listing to save it.' : 'Try a higher budget, a different area, or fewer filters.'}</p>
            </div>
          ))}
        </section>
        <MarketplaceSections />
      </main>
      <SiteFooter />
    </div>
  )
}
