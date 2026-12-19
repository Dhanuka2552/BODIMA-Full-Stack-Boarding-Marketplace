import express, { type ErrorRequestHandler } from 'express'
import mongoose from 'mongoose'
import multer from 'multer'
import { Property, publicVisibility } from './property.js'
import { parsePropertySearch, publicFields } from './public-search.js'
import { createAuthRouter } from './auth/router.js'
import type { TestMailbox } from './auth/security.js'
import { HttpError } from './http-error.js'
import { checkUploadStorage, sendImage } from './owner/images.js'
import { applicationOrigins } from './security.js'
import { protectStaging, renderMode, serveFrontend } from './render.js'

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

export function createApp(mailbox?: TestMailbox) {
  const production = process.env.NODE_ENV === 'production'
  const allowedOrigins = applicationOrigins(production, process.env.APP_ORIGINS)
  const app = express()
  app.disable('x-powered-by')
  const render = renderMode()
  // Cover responses that terminate before CORS or routing, including the staging gate.
  app.use((_request, response, next) => {
    response.set({
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    })
    if (production) response.set('Strict-Transport-Security', 'max-age=31536000')
    next()
  })
  if (render) protectStaging(app)
  if (production && process.env.TRUST_PROXY === 'loopback') {
    app.set('trust proxy', 'loopback')
    app.use((request, response, next) => {
      const started = Date.now()
      response.once('finish', () => {
        const durationMs = Date.now() - started
        if (response.statusCode === 429 || response.statusCode >= 500 || durationMs >= 2000) {
          console.warn(JSON.stringify({ event: 'api_response', status: response.statusCode, durationMs }))
        }
      })
      if (!request.secure) return next(new HttpError(403, 'HTTPS required.'))
      if (process.env.DEPLOYMENT_ENV === 'production' && 'https://' + request.get('host') !== process.env.APP_ORIGINS) {
        return next(new HttpError(403, 'Host is not allowed.'))
      }
      next()
    })
  }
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

  app.use('/api/auth', createAuthRouter(allowedOrigins, mailbox))

  app.get('/api/health', (_request, response) => {
    const ready = mongoose.connection.readyState === 1
    response.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'unavailable',
      service: 'bodima-api',
      database: ready ? 'connected' : 'disconnected',
    })
  })

  app.get('/api/ready', async (_request, response) => {
    response.set('Cache-Control', 'no-store')
    try {
      const db = mongoose.connection.db
      if (!db || mongoose.connection.readyState !== 1) throw new Error()
      if (production) await checkUploadStorage()
      await db.command({ ping: 1 }, { timeoutMS: 3000 })
      response.json({ status: 'ready' })
    } catch {
      response.status(503).json({ status: 'unavailable' })
    }
  })

  app.get('/api/properties', async (request, response) => {
    const { filter, sort, paginated, page, limit } = parsePropertySearch(request.query)
    const properties = Property.find(filter).select(publicFields).sort(sort).maxTimeMS(5000).lean()
    if (!paginated) {
      response.json(await properties)
      return
    }
    const [items, total] = await Promise.all([
      properties.skip((page - 1) * limit).limit(limit),
      Property.countDocuments(filter).maxTimeMS(5000),
    ])
    response.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) })
  })

  app.get('/api/properties/amenities', async (_request, response) => {
    const amenities = await Property.distinct('amenities', publicVisibility).maxTimeMS(5000)
    const unique = new Map<string, string>()
    for (const amenity of amenities.sort((a, b) => a.localeCompare(b, 'en'))) {
      const label = amenity.trim()
      if (label && !unique.has(label.toLowerCase())) unique.set(label.toLowerCase(), label)
    }
    response.json([...unique.values()])
  })

  app.get('/api/properties/:id', async (request, response) => {
    const { id } = request.params
    if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid property ID.')
    const property = await Property.findOne({ _id: id, ...publicVisibility })
      .select(`${publicFields} ownerId`)
      .lean()
    if (!property) throw new HttpError(404, 'Property not found.')
    const { ownerId, ...details } = property
    response.json({ ...details, acceptsRequests: !details.isDemo && !!ownerId })
  })

  app.get('/api/properties/:id/images/:filename', async (request, response) => {
    const { id, filename } = request.params
    if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid property ID.')
    const property = await Property.exists({ _id: id, ...publicVisibility, 'images.filename': filename })
    if (!property) throw new HttpError(404, 'Image not found.')
    await sendImage(response, filename)
  })

  if (render) serveFrontend(app)
  app.use((_request, _response, next) => next(new HttpError(404, 'Route not found.')))
  app.use(handleError)
  return app
}
