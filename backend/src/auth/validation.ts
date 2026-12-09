import { HttpError } from '../http-error.js'
import { roles } from './user.js'

function bodyObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'A JSON object is required.')
  }
  return value as Record<string, unknown>
}

function readEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.')
  }
  return email
}

function readPassword(value: unknown) {
  if (typeof value !== 'string' || !value || Buffer.byteLength(value) > 72) {
    throw new HttpError(400, 'Enter a password up to 72 UTF-8 bytes.')
  }
  return value
}

export function loginInput(input: unknown) {
  const body = bodyObject(input)
  return { email: readEmail(body.email), password: readPassword(body.password) }
}

export function registrationInput(input: unknown) {
  const body = bodyObject(input)
  const { email, password } = loginInput(body)
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim().replace(/[ ()-]/g, '') : ''
  const role = roles.find(option => option === body.role)

  if (fullName.length < 2 || fullName.length > 100 || /\p{Cc}/u.test(fullName)) {
    throw new HttpError(400, 'Enter your full name using 2 to 100 characters.')
  }
  if (!/^\+?\d{9,15}$/.test(phone)) throw new HttpError(400, 'Enter a valid phone number.')
  if (Array.from(password).length < 12) throw new HttpError(400, 'Use a password with at least 12 characters.')
  if (password !== body.confirmPassword) throw new HttpError(400, 'Passwords must match.')
  if (!role) throw new HttpError(400, 'Choose a valid account type.')

  return { fullName, email, phone, password, role }
}
