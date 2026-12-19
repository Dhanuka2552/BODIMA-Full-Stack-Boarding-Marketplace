import { guestPreferences, roomTypes } from './listings'

export const sortOptions = [
  ['newest', 'Newest listings'],
  ['price-low', 'Price low to high'],
  ['price-high', 'Price high to low'],
] as const

export type Sort = typeof sortOptions[number][0]
export interface Filters {
  q: string
  location: string
  minRent: string
  maxRent: string
  roomType: string
  genderPreference: string
  amenities: string[]
}

export interface SearchState { filters: Filters; sort: Sort; page: number }
export const emptyFilters: Filters = { q: '', location: '', minRent: '', maxRent: '', roomType: '', genderPreference: '', amenities: [] }

export function readSearchParams(params: URLSearchParams): SearchState {
  const choice = (name: string, options: readonly string[]) => {
    const value = params.get(name) ?? ''
    return options.includes(value) ? value : ''
  }
  const text = (name: string) => (params.get(name)?.trim() ?? '').slice(0, 100)
  const amenities = [...new Map(params.getAll('amenities').slice(0, 10).map(value => {
    const label = value.trim().slice(0, 100)
    return [label.toLowerCase(), label]
  })).values()].filter(Boolean)
  const requestedPage = Number(params.get('page'))
  return {
    filters: {
      q: text('q'), location: text('location'), minRent: text('minRent'), maxRent: text('maxRent') || text('budget'),
      roomType: choice('roomType', roomTypes), genderPreference: choice('genderPreference', guestPreferences), amenities,
    },
    sort: sortOptions.find(([value]) => value === params.get('sort'))?.[0] ?? 'newest',
    page: Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10000 ? requestedPage : 1,
  }
}

export function searchParams({ filters, sort, page }: SearchState) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (Array.isArray(value)) value.forEach(item => params.append(key, item))
    else if (value.trim()) params.set(key, value.trim())
  }
  if (sort !== 'newest') params.set('sort', sort)
  if (page !== 1) params.set('page', String(page))
  return params
}

export function filterCount(filters: Filters) {
  return Object.values(filters).reduce<number>((count, value) =>
    count + (Array.isArray(value) ? value.length : Number(Boolean(value.trim()))), 0)
}

export function validateFilters({ q, minRent, maxRent }: Filters) {
  if (q.trim() && !/[\p{L}\p{N}]/u.test(q)) return 'Enter a property, location, or university name.'
  if (minRent && (!/^\d+$/.test(minRent) || !Number.isSafeInteger(Number(minRent)))) return 'Enter a valid whole number for minimum rent.'
  if (maxRent && (!/^\d+$/.test(maxRent) || !Number.isSafeInteger(Number(maxRent)) || Number(maxRent) < 1)) return 'Enter a positive whole number for maximum rent.'
  if (minRent && maxRent && Number(minRent) > Number(maxRent)) return 'Minimum rent cannot exceed maximum rent.'
  return ''
}
