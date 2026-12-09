export const locations = ['Malabe', 'Colombo', 'Nugegoda', 'Kottawa', 'Maharagama', 'Battaramulla'] as const
export const roomTypes = ['Private room', 'Shared room', 'Studio'] as const
export const guestPreferences = ['Women only', 'Men only', 'Any gender'] as const

export interface Listing {
  _id: string
  title: string
  location: string
  monthlyRent: number
  roomType: typeof roomTypes[number]
  genderPreference: typeof guestPreferences[number]
  amenities: readonly string[]
  images: readonly { src: string; alt: string }[]
  isDemo: boolean
}

export interface Filters {
  location: string
  budget: string
  roomType: string
  genderPreference: string
}

export const emptyFilters: Filters = { location: '', budget: '', roomType: '', genderPreference: '' }
