import { ArrowLeft, ArrowRight, Heart, Search } from 'lucide-react'
import { sortOptions, type Sort } from '../data/search'
import type { PropertyRequest } from '../data/useProperties'
import { ListingCard } from './ListingCard'

export function ListingResults({ result, sort, favorites, savedOnly, canClear, location, onSort, onSavedView, onFavorite, onClear, onPage, onRetry }: {
  result: PropertyRequest
  sort: Sort
  favorites: string[]
  savedOnly: boolean
  canClear: boolean
  location: string
  onSort: (sort: Sort) => void
  onSavedView: () => void
  onFavorite: (id: string) => void
  onClear: () => void
  onPage: (page: number) => void
  onRetry: () => void
}) {
  const data = result.status === 'success' ? result.data : null
  const listings = data?.items.filter(listing => !savedOnly || favorites.includes(listing._id)) ?? []

  return (
    <section className="container-shell section-space border-t border-line" id="boardings" aria-labelledby="results-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="section-title" id="results-heading" tabIndex={-1}>Featured boardings</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">Explore available rooms. Listings marked as demo use illustrative photos and prices.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="listing-sort" className="text-sm font-semibold">Sort by</label>
            <select id="listing-sort" className="auth-input w-auto text-sm" value={sort} onChange={event => {
              const next = sortOptions.find(([value]) => value === event.currentTarget.value)
              if (next) onSort(next[0])
            }}>
              {sortOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </div>
          <button className="button button-outline" type="button" aria-pressed={savedOnly} onClick={onSavedView}>
            <Heart size={17} fill={savedOnly ? 'currentColor' : 'none'} aria-hidden="true" /> Saved ({favorites.length})
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
        <p role="status">
          {result.status === 'loading' && 'Loading listings…'}
          {data && (savedOnly
            ? `${listings.length} saved ${listings.length === 1 ? 'listing' : 'listings'} on this page`
            : `${data.total} ${data.total === 1 ? 'listing' : 'listings'}${location ? ` in ${location}` : ''}`)}
        </p>
        {canClear && <button className="font-semibold text-brand-accent underline underline-offset-4" type="button" onClick={onClear}>Clear all filters</button>}
      </div>
      {result.status === 'error' && (
        <div className="search-message">
          <p className="font-semibold" role="alert">{result.message}</p>
          <button className="button button-outline mt-4" type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {data && (listings.length ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map(listing => <ListingCard listing={listing} key={listing._id} favorite={favorites.includes(listing._id)} onToggle={() => onFavorite(listing._id)} />)}
        </div>
      ) : (
        <div className="search-message">
          <Search className="mx-auto text-brand-accent" aria-hidden="true" />
          <p className="mt-3 font-semibold">{savedOnly ? 'No saved rooms on this page' : data.total ? 'No listings on this page' : 'No rooms match your search'}</p>
          <p className="mt-2 text-sm text-muted">{savedOnly ? 'Browse another page or turn off the Saved view.' : data.total ? 'Return to the first page to view the matching properties.' : 'Try a different name, budget, or fewer filters.'}</p>
          {!savedOnly && data.total > 0 && <button className="button button-outline mt-4" type="button" onClick={() => onPage(1)}>First page</button>}
        </div>
      ))}
      {data && data.totalPages > 1 && (
        <nav className="mt-6 flex flex-wrap items-center justify-center gap-3 text-sm text-muted" aria-label="Search result pages">
          <button className="button button-outline disabled:cursor-default disabled:opacity-50" type="button" disabled={data.page <= 1} onClick={() => onPage(Math.min(data.page - 1, data.totalPages))}>
            <ArrowLeft size={16} aria-hidden="true" /> Previous
          </button>
          <span>Page {data.page} of {data.totalPages}</span>
          <button className="button button-outline disabled:cursor-default disabled:opacity-50" type="button" disabled={data.page >= data.totalPages || data.page >= 10000} onClick={() => onPage(data.page + 1)}>
            Next <ArrowRight size={16} aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  )
}
