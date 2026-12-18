import { HttpError } from '../http-error.js'
import { publicRoles } from './user.js'

function bodyObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'A JSON object is required.')
  }
  return value as Record<string, unknown>
}

export function readEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.')
  }
  return email
}

export function readPassword(value: unknown) {
  if (typeof value !== 'string' || !value || Buffer.byteLength(value) > 72) {
    throw new HttpError(400, 'Enter a password up to 72 UTF-8 bytes.')
  }
  return value
}

export function loginInput(input: unknown) {
  const body = bodyObject(input)
  return { email: readEmail(body.email), password: readPassword(body.password) }
}

export function accountInput(input: Record<string, unknown>) {
  const email = readEmail(input.email)
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : ''
  const phone = typeof input.phone === 'string' ? input.phone.trim().replace(/[ ()-]/g, '') : ''
  if (fullName.length < 2 || fullName.length > 100 || /\p{Cc}/u.test(fullName)) {
    throw new HttpError(400, 'Enter your full name using 2 to 100 characters.')
  }
  if (!/^\+?\d{9,15}$/.test(phone)) throw new HttpError(400, 'Enter a valid phone number.')
  return { fullName, email, phone }
}

export function strongPassword(value: unknown) {
  const password = readPassword(value)
  if (Array.from(password).length < 12) throw new HttpError(400, 'Use a password with at least 12 characters.')
  return password
}

export function registrationInput(input: unknown) {
  const body = bodyObject(input)
  const role = publicRoles.find(option => option === body.role)
  if (!role) throw new HttpError(400, 'Choose a valid account type.')
  const profile = accountInput(body)
  const password = strongPassword(body.password)
  if (password !== body.confirmPassword) throw new HttpError(400, 'Passwords must match.')
  return { ...profile, password, role }
}

export function profileInput(input: unknown) {
  const body = bodyObject(input)
  if (Object.keys(body).some(key => !['fullName', 'email', 'phone', 'currentPassword'].includes(key))) {
    throw new HttpError(400, 'Only profile fields can be updated.')
  }
  return { profile: accountInput(body), currentPassword: body.currentPassword === undefined ? undefined : readPassword(body.currentPassword) }
}
