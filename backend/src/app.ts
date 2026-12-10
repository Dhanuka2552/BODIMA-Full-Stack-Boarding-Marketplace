import express, { type ErrorRequestHandler } from 'express'
import mongoose, { type QueryFilter, type InferSchemaType } from 'mongoose'
import multer from 'multer'
import { genderPreferences, Property, roomTypes } from './property.js'
import { createAuthRouter } from './auth/router.js'
import { HttpError } from './http-error.js'
import { sendImage } from './owner/images.js'

const allowedOrigins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])
const filterNames = new Set(['location', 'budget', 'roomType', 'genderPreference'])

function readFilter(value: unknown) {
  if (typeof value !== 'string') throw new HttpError(400, 'Each filter must have a single value.')
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 100) {
    throw new HttpError(400, 'Invalid filter value.')
  }
  return trimmed
}

function readChoice<T extends string>(value: unknown, options: readonly T[]) {
  const text = readFilter(value)
  const choice = options.find(option => option === text)
  if (!choice) throw new HttpError(400, 'Invalid filter value.')
  return choice
}

function publicFilter(query: express.Request['query']) {
  for (const name of Object.keys(query)) {
    if (!filterNames.has(name)) throw new HttpError(400, `Unsupported filter: ${name}`)
  }

  const filter: QueryFilter<InferSchemaType<typeof Property.schema>> = {
    status: 'published',
    isAvailable: true,
  }

  if (query.location !== undefined) {
    const location = readFilter(query.location)
    const escaped = location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    filter.location = new RegExp(`^${escaped}$`, 'i')
  }
  if (query.budget !== undefined) {
    const budget = readFilter(query.budget)
    if (!/^\d+$/.test(budget) || !Number.isSafeInteger(Number(budget)) || Number(budget) < 1) {
      throw new HttpError(400, 'Budget must be a positive whole number in LKR.')
    }
    filter.monthlyRent = { $lte: Number(budget) }
  }
  if (query.roomType !== undefined) filter.roomType = readChoice(query.roomType, roomTypes)
  if (query.genderPreference !== undefined) {
    const preference = readChoice(query.genderPreference, genderPreferences)
    filter.genderPreference = { $in: [preference, 'Any gender'] }
  }

  return filter
}

const publicFields = 'title description location monthlyRent securityDeposit roomType genderPreference amenities images nearbyUniversities isAvailable status isDemo createdAt updatedAt'

export const app = express()
app.disable('x-powered-by')
app.use((request, response, next) => {
  response.vary('Origin')
  const origin = request.get('Origin')
  if (origin) {
    if (!allowedOrigins.has(origin)) return next(new HttpError(403, 'Origin is not allowed.'))
    response.set('Access-Control-Allow-Origin', origin)
    response.set('Access-Control-Allow-Credentials', 'true')
    if (request.method === 'OPTIONS') {
      response.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
      response.set('Access-Control-Allow-Headers', 'Content-Type, X-Bodima-CSRF')
      return response.status(204).end()
    }
  }
  next()
})

app.use('/api/auth', createAuthRouter(allowedOrigins))

app.get('/api/health', (_request, response) => {
  const ready = mongoose.connection.readyState === 1
  response.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'unavailable',
    service: 'bodima-api',
    database: ready ? 'connected' : 'disconnected',
  })
})

app.get('/api/properties', async (request, response) => {
  const properties = await Property.find(publicFilter(request.query))
    .select(publicFields)
    .sort({ createdAt: 1, _id: 1 })
    .lean()
  response.json(properties)
})

app.get('/api/properties/:id', async (request, response) => {
  const { id } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid property ID.')
  const property = await Property.findOne({ _id: id, status: 'published', isAvailable: true })
    .select(publicFields)
    .lean()
  if (!property) throw new HttpError(404, 'Property not found.')
  response.json(property)
})

app.get('/api/properties/:id/images/:filename', async (request, response) => {
  const { id, filename } = request.params
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid property ID.')
  const property = await Property.exists({ _id: id, status: 'published', isAvailable: true, 'images.filename': filename })
  if (!property) throw new HttpError(404, 'Image not found.')
  await sendImage(response, filename)
})

app.use((_request, _response, next) => next(new HttpError(404, 'Route not found.')))

const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message })
    return
  }
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_FIELD_VALUE'
    response.status(tooLarge ? 413 : 400).json({ error: tooLarge ? 'The upload exceeds the size limit.' : 'Invalid upload. You can attach up to six property images.' })
    return
  }
  if (error instanceof mongoose.Error.VersionError || error instanceof mongoose.Error.DocumentNotFoundError) {
    response.status(409).json({ error: 'The property changed. Refresh the dashboard and try again.' })
    return
  }
  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    response.status(400).json({ error: 'Invalid JSON.' })
    return
  }
  if (error instanceof Error && 'status' in error && error.status === 413) {
    response.status(413).json({ error: 'Request body is too large.' })
    return
  }
  console.error('BODIMA API request failed.', error instanceof Error ? error.name : 'Unknown error')
  response.status(500).json({ error: 'The request could not be completed.' })
}

app.use(handleError)
