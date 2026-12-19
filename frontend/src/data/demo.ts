import { demoProperties } from '../../../backend/src/seed-data'
import type { Listing } from './listings'
import type { SearchState } from './search'
import type { PropertyRequest } from './useProperties'

export const portfolio = import.meta.env.MODE === 'portfolio'

// Only the synthetic seed constants are imported. No seed script or database client.
export const rooms = (portfolio ? demoProperties : []).map(room => ({
  _id: room.demoSeedKey.slice('phase-2-'.length),
  title: room.title, location: room.location, description: room.description,
  roomType: room.roomType, genderPreference: room.genderPreference,
  monthlyRent: room.monthlyRent, securityDeposit: room.securityDeposit,
  amenities: room.amenities, nearbyUniversities: room.nearbyUniversities,
  isDemo: true, images: room.images.map(({ src, alt }) => ({ src: '/demo' + src, alt })),
} satisfies Listing & { description: string; securityDeposit: number }))

export const demoAmenities = [...new Set(rooms.flatMap(room => [...room.amenities]))].sort()

export function searchDemo({ filters: f, sort, page }: SearchState): PropertyRequest {
  const terms = f.q.toLowerCase().split(/\s+/)
  const matches = rooms.filter(room => {
    const text = [room.title, room.location, room.description, ...room.nearbyUniversities].join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
      && room.location.toLowerCase().includes(f.location.toLowerCase())
      && (!f.minRent || room.monthlyRent >= Number(f.minRent))
      && (!f.maxRent || room.monthlyRent <= Number(f.maxRent))
      && (!f.roomType || room.roomType === f.roomType)
      && (!f.genderPreference || room.genderPreference === f.genderPreference)
      && f.amenities.every(a => room.amenities.some(b => a.toLowerCase() === b.toLowerCase()))
  })
  if (sort !== 'newest') matches.sort((a, b) => (a.monthlyRent - b.monthlyRent) * (sort === 'price-low' ? 1 : -1))
  const limit = 6
  return { status: 'success', data: {
    items: matches.slice((page - 1) * limit, page * limit), total: matches.length,
    page, limit, totalPages: Math.ceil(matches.length / limit),
  } }
}
