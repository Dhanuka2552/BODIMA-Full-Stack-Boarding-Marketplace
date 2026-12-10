import { HttpError } from '../http-error.js'
import { genderPreferences, roomTypes } from '../property.js'

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Invalid property details.')
  return value as Record<string, unknown>
}

function text(value: unknown, label: string, max: number, optional = false) {
  const result = typeof value === 'string' ? value.trim() : ''
  if ((!optional && !result) || result.length > max || (value !== undefined && typeof value !== 'string')) {
    throw new HttpError(400, `${label} must contain ${optional ? 'up to' : '1 to'} ${max} characters.`)
  }
  return result
}

function list(value: unknown, label: string) {
  if (!Array.isArray(value) || value.length > 20) throw new HttpError(400, `${label} may contain up to 20 entries.`)
  return [...new Set(value.map(item => text(item, label, 100)))]
}

function money(value: unknown, label: string, min: number) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > 100000000) {
    throw new HttpError(400, `${label} must be a whole LKR amount between ${min} and 100,000,000.`)
  }
  return value
}

export function parseProperty(raw: unknown) {
  let parsed: unknown
  try {
    if (typeof raw === 'string') parsed = JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'Invalid property details.')
  }
  const input = object(parsed)
  const roomType = roomTypes.find(type => type === input.roomType)
  const genderPreference = genderPreferences.find(preference => preference === input.genderPreference)
  if (!roomType || !genderPreference) throw new HttpError(400, 'Choose a valid room type and gender preference.')
  if (typeof input.isAvailable !== 'boolean') throw new HttpError(400, 'Choose an availability status.')

  const details = object(input.contact)
  const phone = text(details.phone, 'Contact phone', 25).replace(/[ ()-]/g, '')
  const email = text(details.email, 'Contact email', 254, true).toLowerCase()
  if (!/^\+?\d{9,15}$/.test(phone)) throw new HttpError(400, 'Enter a valid contact phone number.')
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid contact email.')

  return {
    title: text(input.title, 'Title', 160),
    description: text(input.description, 'Description', 4000),
    address: text(input.address, 'Address', 250),
    location: text(input.location, 'Location', 100),
    monthlyRent: money(input.monthlyRent, 'Monthly rent', 1),
    securityDeposit: money(input.securityDeposit, 'Security deposit', 0),
    roomType,
    genderPreference,
    amenities: list(input.amenities, 'Facilities'),
    nearbyUniversities: list(input.nearbyUniversities, 'Nearby universities'),
    contact: { name: text(details.name, 'Contact name', 100), phone, email },
    isAvailable: input.isAvailable,
  }
}

export function retainedNames(raw: unknown, current: readonly string[]) {
  if (raw === undefined) return [...current]
  let parsed: unknown
  try {
    if (typeof raw === 'string') parsed = JSON.parse(raw)
  } catch {
    throw new HttpError(400, 'Invalid retained images.')
  }
  if (!Array.isArray(parsed) || parsed.length > current.length || new Set(parsed).size !== parsed.length ||
      !parsed.every(name => typeof name === 'string' && current.includes(name))) {
    throw new HttpError(400, 'Retained images must belong to this property.')
  }
  return parsed as string[]
}
