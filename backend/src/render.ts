import { timingSafeEqual } from 'node:crypto'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express, { type Express } from 'express'
import { protectedLimit } from './limits.js'
import mongoose from 'mongoose'
import { mountPortfolio } from './portfolio.js'

export function renderMode() {
  const env = process.env
  if (env.DEPLOYMENT_ENV === 'production') {
    // Public production runs only behind our loopback proxy. Never ungate a Render service.
    const url = URL.parse(env.APP_ORIGINS ?? '')
    if (env.NODE_ENV !== 'production' || env.RENDER || env.RENDER_EXTERNAL_URL || env.RENDER_SERVICE_ID
      || env.STAGING_ACCESS_PASSWORD || env.PROPERTY_UPLOAD_DIR || env.HOST !== '127.0.0.1'
      || env.TRUST_PROXY !== 'loopback' || !url || url.origin !== env.APP_ORIGINS || url.protocol !== 'https:'
      || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(url.hostname)
      || /(^|\.)(onrender\.com|example\.com|localhost|local|invalid)$|(^|[.-])staging([.-]|$)/i.test(url.hostname)
      || env.JWT_SECRET === env.CLOUDINARY_API_SECRET) throw new Error('Invalid production profile.')
    return false
  }
  if (!env.RENDER && !env.RENDER_EXTERNAL_URL && env.TRUST_PROXY !== 'render'
    && !env.STAGING_ACCESS_PASSWORD && !env.CLOUDINARY_API_SECRET) return false
  if (env.NODE_ENV !== 'production' || env.DEPLOYMENT_ENV !== 'staging'
    || env.TRUST_PROXY !== 'render' || env.HOST !== '0.0.0.0' || !env.PORT
    || !env.APP_ORIGINS || !/^https:\/\/[a-z0-9-]+\.onrender\.com$/.test(env.APP_ORIGINS)
    || env.APP_ORIGINS !== env.RENDER_EXTERNAL_URL) throw new Error('Invalid Render staging profile.')
  return true
}

const root = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))

export function protectStaging(app: Express) {
  const password = process.env.STAGING_ACCESS_PASSWORD
  if (!password || !/^[a-f0-9]{64}$/i.test(password) || /^(.{1,16})\1+$/i.test(password)
    || password === process.env.JWT_SECRET || !existsSync(root + 'index.html')) {
    throw new Error('Missing staging access protection or frontend.')
  }
  const expected = Buffer.from('Basic ' + Buffer.from('staging:' + password).toString('base64'))
  app.set('trust proxy', 1)
  app.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' })
    next()
  })
  app.get('/api/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' })
  })
  app.use((req, res, next) => {
    if (!req.secure || req.get('X-Forwarded-Proto') !== 'https'
      || 'https://' + req.get('host') !== process.env.APP_ORIGINS) return res.sendStatus(403)
    next()
  })
  if (process.env.PUBLIC_PORTFOLIO_DEMO === 'true') mountPortfolio(app, root)
  const failures = protectedLimit('gate', { windowMs: 900000, limit: 20, legacyHeaders: false })
  app.use((req, res, next) => {
    const supplied = Buffer.from(req.get('authorization') ?? '')
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) {
      delete req.headers.authorization
      return next()
    }
    return failures(req, res, error => {
      if (error) return next(error)
      res.set('WWW-Authenticate', 'Basic realm="BODIMA staging"').sendStatus(401)
    })
  })
}

export function serveFrontend(app: Express) {
  app.use((req, res, next) => {
    if (/^\/api(?:\/|$)/i.test(req.path)) return next()
    res.set('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'; img-src 'self' blob: data:")
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    next()
  })
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Route not found.' }))
  app.use(express.static(root, { redirect: false, cacheControl: false }))
  app.get(/.*/, (req, res, next) => {
    if (/^\/(assets|images)(\/|$)|\.[^/]+$/i.test(req.path) || !req.accepts('html')) return next()
    res.sendFile('index.html', { root, cacheControl: false })
  })
}
