import { Banknote, BedDouble, MapPin, Search, UsersRound } from 'lucide-react'
import { guestPreferences, locations, roomTypes, type Filters } from '../data/listings'

const fields = [
  { name: 'location', label: 'Location', placeholder: 'Any location', icon: MapPin, options: locations.map(value => [value, value]) },
  { name: 'budget', label: 'Monthly budget', placeholder: 'Any budget', icon: Banknote, options: [['20000', 'Up to LKR 20,000'], ['25000', 'Up to LKR 25,000'], ['35000', 'Up to LKR 35,000'], ['45000', 'Up to LKR 45,000']] },
  { name: 'roomType', label: 'Room type', placeholder: 'Any room type', icon: BedDouble, options: roomTypes.map(value => [value, value]) },
  { name: 'genderPreference', label: 'Gender preference', placeholder: 'No preference', icon: UsersRound, options: guestPreferences.map(value => [value, value]) },
] as const

interface SearchFormProps {
  filters: Filters
  onChange: (filters: Filters) => void
  onSearch: () => void
}

export function SearchForm({ filters, onChange, onSearch }: SearchFormProps) {
  return (
    <form className="search-panel" aria-label="Find boarding" onSubmit={event => {
      event.preventDefault()
      onSearch()
    }}>
      {fields.map(({ name, label, placeholder, icon: Icon, options }) => (
        <div className="search-field" key={name}>
          <label htmlFor={`search-${name}`} className="flex items-center gap-2 text-sm font-semibold">
            <Icon size={16} className="text-brand-accent" aria-hidden="true" />{label}
          </label>
          <select id={`search-${name}`} value={filters[name]} onChange={event => onChange({ ...filters, [name]: event.currentTarget.value })}>
            <option value="">{placeholder}</option>
            {options.map(([value, text]) => <option value={value} key={value}>{text}</option>)}
          </select>
        </div>
      ))}
      <button className="button button-primary search-submit" type="submit"><Search size={18} aria-hidden="true" />Search</button>
    </form>
  )
}
