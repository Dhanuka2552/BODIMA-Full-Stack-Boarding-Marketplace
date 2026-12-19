import { demoProperties } from '../../../backend/src/seed-data'
import type { OwnedProperty } from '../owner/api'
import type { SearchState } from './search'
import type { PropertyRequest } from './useProperties'

export const portfolio = import.meta.env.MODE === 'portfolio'

// Only the synthetic seed constants are imported. No seed script or database client.
export type Room = OwnedProperty & { _id: string; isDemo: boolean; acceptsRequests: boolean; revision: number }
export const rooms: Room[] = portfolio ? demoProperties.map((room, index) => ({
  id: String(index + 1).padStart(24, '0'),
  address: '12 Lake Lane, ' + room.location,
  contact: { name: 'Kavindi Silva', phone: '0000000000', email: 'owner@example.invalid' },
  status: 'published', isAvailable: true, acceptsRequests: true, revision: 1,
  _id: String(index + 1).padStart(24, '0'),
  title: room.title, location: room.location, description: room.description,
  roomType: room.roomType, genderPreference: room.genderPreference,
  monthlyRent: room.monthlyRent, securityDeposit: room.securityDeposit,
  amenities: [...room.amenities], nearbyUniversities: [...room.nearbyUniversities],
  isDemo: true, images: room.images.map(({ src, alt }) => ({ name: src, src: '/demo' + src, alt })),
})) : []
const legacyIds = portfolio ? new Map<string, string>(demoProperties.map((room, index) => [room.demoSeedKey.slice(8), rooms[index].id])) : undefined
export function lookup(id?: string) {
  return rooms.find(room => room.status === 'published' && room.isAvailable &&
    room.id === (legacyIds?.get(id ?? '') ?? id))
}

export const demoAmenities = [...new Set(rooms.flatMap(room => [...room.amenities]))].sort()

export function searchDemo({ filters: f, sort, page }: SearchState): PropertyRequest {
  const terms = f.q.toLowerCase().split(/\s+/)
  const matches = rooms.filter(room => {
    if (!room.isAvailable || room.status !== 'published') return false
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
