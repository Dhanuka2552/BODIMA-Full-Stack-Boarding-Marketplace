import type { InferSchemaType, QueryFilter } from 'mongoose'
import { HttpError } from './http-error.js'
import { genderPreferences, publicVisibility, roomTypes, type Property } from './property.js'

export const publicFields = 'title description location monthlyRent securityDeposit roomType genderPreference amenities images nearbyUniversities isAvailable status isDemo createdAt updatedAt'

const filterNames = new Set(['q', 'location', 'budget', 'minRent', 'maxRent', 'roomType', 'genderPreference', 'amenities', 'sort', 'page', 'limit'])
const sorts = {
  newest: { createdAt: -1, _id: -1 },
  'price-low': { monthlyRent: 1, _id: 1 },
  'price-high': { monthlyRent: -1, _id: -1 },
} as const

function readText(value: unknown, label: string, maxLength = 100) {
  if (typeof value !== 'string') throw new HttpError(400, `Provide one value for ${label}.`)
  const text = value.trim()
  if (!text || text.length > maxLength || /\p{Cc}/u.test(text)) throw new HttpError(400, `Invalid ${label}.`)
  return text
}

function readInteger(value: unknown, label: string, minimum: number, maximum = Number.MAX_SAFE_INTEGER) {
  const text = readText(value, label)
  const number = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(number) || number < minimum || number > maximum) {
    throw new HttpError(400, `Invalid ${label}. Use a whole number between ${minimum} and ${maximum}.`)
  }
  return number
}

function readChoice<T extends string>(value: unknown, label: string, options: readonly T[]) {
  const text = readText(value, label)
  const choice = options.find(option => option === text)
  if (!choice) throw new HttpError(400, `Invalid ${label}.`)
  return choice
}

function exactMatch(text: string) {
  return new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
}

function readAmenities(value: unknown) {
  const values = Array.isArray(value) ? value : [value]
  if (!values.length || values.length > 10) throw new HttpError(400, 'Choose up to 10 amenities.')
  return [...new Set(values.map(item => readText(item, 'amenity').toLowerCase()))].map(exactMatch)
}

function readSearch(value: unknown) {
  const terms = readText(value, 'search text').match(/[\p{L}\p{M}\p{N}]+/gu)
  if (!terms?.length) throw new HttpError(400, 'Search text must contain a letter or number.')
  return terms.length === 1 ? terms[0] : `"${terms.join(' ')}"`
}

export function parsePropertySearch(query: Record<string, unknown>) {
  for (const name of Object.keys(query)) {
    if (!filterNames.has(name)) throw new HttpError(400, 'Unsupported property search parameter.')
  }

  const filter: QueryFilter<InferSchemaType<typeof Property.schema>> = { ...publicVisibility }
  if (query.q !== undefined) filter.$text = { $search: readSearch(query.q) }
  if (query.location !== undefined) filter.location = exactMatch(readText(query.location, 'location'))
  if (query.roomType !== undefined) filter.roomType = readChoice(query.roomType, 'room type', roomTypes)
  if (query.genderPreference !== undefined) {
    const preference = readChoice(query.genderPreference, 'gender preference', genderPreferences)
    filter.genderPreference = preference === 'Any gender' ? preference : { $in: [preference, 'Any gender'] }
  }
  if (query.amenities !== undefined) filter.amenities = { $all: readAmenities(query.amenities) }

  const minRent = query.minRent === undefined ? undefined : readInteger(query.minRent, 'minimum rent', 0)
  const maxRent = query.maxRent === undefined ? undefined : readInteger(query.maxRent, 'maximum rent', 1)
  const budget = query.budget === undefined ? undefined : readInteger(query.budget, 'budget', 1)
  const upper = Math.min(maxRent ?? Infinity, budget ?? Infinity)
  if (minRent !== undefined && minRent > upper) throw new HttpError(400, 'Minimum rent cannot exceed maximum rent.')
  if (minRent !== undefined || Number.isFinite(upper)) {
    filter.monthlyRent = { ...(minRent === undefined ? {} : { $gte: minRent }), ...(Number.isFinite(upper) ? { $lte: upper } : {}) }
  }

  const paginated = query.page !== undefined || query.limit !== undefined
  const page = query.page === undefined ? 1 : readInteger(query.page, 'page', 1, 10000)
  const limit = query.limit === undefined ? 6 : readInteger(query.limit, 'page size', 1, 50)
  const sort = query.sort === undefined
    ? (paginated ? sorts.newest : { createdAt: 1, _id: 1 } as const)
    : sorts[readChoice(query.sort, 'sort order', ['newest', 'price-low', 'price-high'] as const)]

  return { filter, sort, paginated, page, limit }
}
