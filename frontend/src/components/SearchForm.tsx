import { MapPin, Search, SlidersHorizontal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { guestPreferences, locations, roomTypes } from '../data/listings'
import { filterCount, validateFilters, type Filters } from '../data/search'
import { AmenityFilters } from './AmenityFilters'

const rentFields = [['minRent', 'Minimum rent (LKR)'], ['maxRent', 'Maximum rent (LKR)']] as const
const selectFields = [
  ['roomType', 'Room type', 'Any room type', roomTypes],
  ['genderPreference', 'Gender preference', 'No preference', guestPreferences],
] as const

export function SearchForm({ filters, onSearch, onClear }: {
  filters: Filters; onSearch: (filters: Filters) => void; onClear: () => void
}) {
  const [draft, setDraft] = useState(filters)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const extraCount = filterCount({ ...draft, q: '', location: '' })

  function change<K extends keyof Filters>(name: K, value: Filters[K]) {
    setDraft(current => ({ ...current, [name]: value }))
    setError('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const problem = validateFilters(draft)
    setError(problem)
    if (problem) {
      setOpen(true)
      return
    }
    onSearch(draft)
  }

  return (
    <form id="search" className="search-panel" aria-label="Find boarding" tabIndex={-1} onSubmit={submit}>
      <div className="search-main">
        <div className="search-field">
          <label htmlFor="search-q" className="search-label"><Search size={16} aria-hidden="true" /> Property or university</label>
          <input id="search-q" type="search" value={draft.q} onChange={event => change('q', event.currentTarget.value)}
            placeholder="e.g. The Garden Room or SLIIT" maxLength={100} />
        </div>
        <div className="search-field">
          <label htmlFor="search-location" className="search-label"><MapPin size={16} aria-hidden="true" /> Location</label>
          <input id="search-location" value={draft.location} onChange={event => change('location', event.currentTarget.value)}
            placeholder="Any location" list="boarding-locations" maxLength={100} />
          <datalist id="boarding-locations">{locations.map(location => <option value={location} key={location} />)}</datalist>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
          <button className="button button-outline" type="button" aria-expanded={open} aria-controls="boarding-filters" onClick={() => setOpen(!open)}>
            <SlidersHorizontal size={17} aria-hidden="true" /> Filters{extraCount ? ` (${extraCount})` : ''}
          </button>
          <button className="button button-primary" type="submit"><Search size={18} aria-hidden="true" /> Search</button>
        </div>
      </div>
      <div className="search-advanced" id="boarding-filters" hidden={!open}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {rentFields.map(([name, label]) => (
            <div key={name}>
              <label className="auth-label" htmlFor={`search-${name}`}>{label}</label>
              <input id={`search-${name}`} className="auth-input" inputMode="numeric" maxLength={16}
                placeholder={name === 'minRent' ? 'No minimum' : 'No maximum'} value={draft[name]} onChange={event => change(name, event.currentTarget.value)} />
            </div>
          ))}
          {selectFields.map(([name, label, placeholder, options]) => (
            <div key={name}>
              <label className="auth-label" htmlFor={`search-${name}`}>{label}</label>
              <select id={`search-${name}`} className="auth-input" value={draft[name]} onChange={event => change(name, event.currentTarget.value)}>
                <option value="">{placeholder}</option>
                {options.map(value => <option value={value} key={value}>{value}</option>)}
              </select>
            </div>
          ))}
        </div>
        {open && <div className="mt-5"><AmenityFilters selected={draft.amenities} onChange={values => change('amenities', values)} /></div>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="button button-primary" type="submit">Apply filters</button>
          <button className="button button-outline" type="button" onClick={onClear}>Clear all filters</button>
        </div>
      </div>
      {error && <p className="px-3 py-2 text-sm font-semibold text-red-800" role="alert">{error}</p>}
    </form>
  )
}
