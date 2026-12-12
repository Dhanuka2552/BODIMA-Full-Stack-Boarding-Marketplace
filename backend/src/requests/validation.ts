import mongoose from 'mongoose'
import { HttpError } from '../http-error.js'

const day = 86_400_000
const colombo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' })

export const today = () => colombo.format(new Date())

export function objectId(value: unknown) {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid ID.')
  return new mongoose.Types.ObjectId(value)
}

export function fields(value: unknown, allowed: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !allowed.includes(key))) {
    throw new HttpError(400, 'Invalid request fields.')
  }
  return value as Record<string, unknown>
}

export function messageText(value: unknown, label: string, limit: number, required = false) {
  if (value === undefined && !required) return undefined
  if (typeof value !== 'string') throw new HttpError(400, `Enter a valid ${label}.`)
  const text = value.replace(/\r\n?/g, '\n').trim()
  if ((required && !text) || text.length > limit || /\p{Cc}/u.test(text.replace(/[\n\t]/g, ''))) {
    throw new HttpError(400, `Enter a valid ${label} up to ${limit} characters.`)
  }
  return text || undefined
}

export function bookingInput(value: unknown) {
  const input = fields(value, ['moveIn', 'durationMonths', 'message'])
  const date = input.moveIn
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new HttpError(400, 'Enter a valid move-in date.')
  }
  const start = new Date(date + 'T00:00:00Z')
  const current = today()
  if (!Number.isFinite(start.getTime()) || start.toISOString().slice(0, 10) !== date || date < current
    || start.getTime() > Date.parse(current) + 365 * day) {
    throw new HttpError(400, 'Choose a valid move-in date within the next 365 days.')
  }
  const months = input.durationMonths
  if (typeof months !== 'number' || !Number.isInteger(months) || months < 1 || months > 24) {
    throw new HttpError(400, 'Choose a rental duration from 1 to 24 months.')
  }
  const lastDay = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months + 1, 0))
  lastDay.setUTCDate(Math.min(start.getUTCDate(), lastDay.getUTCDate()))
  return { moveIn: date, moveOut: lastDay.toISOString().slice(0, 10), durationMonths: months, message: messageText(input.message, 'message', 1000) }
}

export function rentalDays(moveIn: string, moveOut: string) {
  const first = Date.parse(moveIn) / day
  const end = Date.parse(moveOut) / day
  return Array.from({ length: end - first }, (_, index) => first + index)
}

export function historyPage(value: unknown) {
  if (value === undefined) return 1
  if (typeof value !== 'string' || !/^[1-9]\d{0,4}$/.test(value)) throw new HttpError(400, 'Invalid page.')
  return Number(value)
}
