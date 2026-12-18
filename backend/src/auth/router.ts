import { randomUUID } from 'node:crypto'
import bcrypt from 'bcrypt'
import express, { type CookieOptions, type Request, type RequestHandler, type Response } from 'express'
import { protectedLimit } from '../limits.js'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import mongoose from 'mongoose'
import { adminRouter } from '../admin/router.js'
import { messaging, notifications } from '../communication/router.js'
import { HttpError } from '../http-error.js'
import { ownerProperties } from '../owner/router.js'
import { tenantRouter } from '../tenant/router.js'
import { ownerRequests, tenantRequests } from '../requests/router.js'
import { AuthSession, User, type Role } from './user.js'
import { hashPassword } from './password.js'
import { loginInput, registrationInput } from './validation.js'
import { json, recoveryRouter, securityLimit, securityRouter, type TestMailbox } from './security.js'
import { caseRouter, requestDeletion, reviewRouter } from '../support.js'

const cookieName = 'bodima_session'
const issuer = 'bodima-api'
const audience = 'bodima-web'
const dummyHash = hashPassword(randomUUID())

export function authSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || !/^[a-f0-9]{64,}$/i.test(secret)
    || (process.env.NODE_ENV === 'production' && (secret.length % 2 !== 0 || /^(.{1,16})\1+$/i.test(secret)))) {
    throw new Error('Set JWT_SECRET to at least 32 random bytes encoded as hex.')
  }
  return secret
}

function cookieOptions(): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api/auth' }
}

function sessionClaims(request: Request) {
  const token = request.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1)
  if (!token) return
  let claims: string | JwtPayload
  try {
    claims = jwt.verify(token, authSecret(), { algorithms: ['HS256'], issuer, audience })
  } catch {
    return
  }
  if (typeof claims === 'string' || !Number.isFinite(claims.exp) || typeof claims.jti !== 'string'
    || typeof claims.sub !== 'string' || !mongoose.isObjectIdOrHexString(claims.sub)) return
  return { sessionId: claims.jti, userId: claims.sub, version: claims.version ?? 0, issued: claims.iat }
}

async function issueSession(request: Request, response: Response, user: InstanceType<typeof User>) {
  const userId = user.id as string
  const lifetimeSeconds = user.role === 'admin' ? 1800 : 28800
  const previous = sessionClaims(request)
  if (previous) await AuthSession.deleteOne({ _id: previous.sessionId, userId: previous.userId })

  const sessionId = randomUUID()
  const token = jwt.sign({ version: user.credentialVersion ?? 0 }, authSecret(), {
    algorithm: 'HS256', issuer, audience, subject: userId, jwtid: sessionId, expiresIn: lifetimeSeconds,
  })
  await AuthSession.create({ _id: sessionId, userId, expiresAt: new Date(Date.now() + lifetimeSeconds * 1000) })
  response.cookie(cookieName, token, { ...cookieOptions(), maxAge: lifetimeSeconds * 1000 })
}

function requireUser(role?: Role): RequestHandler {
  return async (request, response, next) => {
    const claims = sessionClaims(request)
    if (!claims) throw new HttpError(401, 'Sign in to continue.')
    const session = await AuthSession.exists({ _id: claims.sessionId, userId: claims.userId, expiresAt: { $gt: new Date() } })
    if (!session) throw new HttpError(401, 'Sign in to continue.')
    const user = await User.findById(claims.userId).select('fullName email phone role +credentialVersion')
    if (!user || claims.version !== (user.credentialVersion ?? 0)
      || (user.role === 'admin' && (!claims.issued || claims.issued + 1800 <= Date.now() / 1000))) {
      throw new HttpError(401, 'Sign in to continue.')
    }
    response.locals.version = claims.version
    if (role && user.role !== role) throw new HttpError(403, 'Your account cannot access this area.')
    response.locals.user = publicUser(user)
    next()
  }
}

function publicUser(user: InstanceType<typeof User>) {
  return { id: user.id as string, fullName: user.fullName, email: user.email, phone: user.phone, role: user.role }
}

function mutationLimit(limit: number, skipSuccessfulRequests = false) {
  return protectedLimit(skipSuccessfulRequests ? 'login' : 'register', {
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  })
}

export function createAuthRouter(allowedOrigins: ReadonlySet<string>, mailbox?: TestMailbox) {
  const router = express.Router()
  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store')
    if (['POST', 'PATCH', 'DELETE'].includes(request.method)) {
      const origin = request.get('Origin')
      if (!origin || !allowedOrigins.has(origin) || request.get('X-Bodima-CSRF') !== '1') {
        return next(new HttpError(403, 'The request could not be verified.'))
      }
    }
    next()
  })
  router.use('/recovery', recoveryRouter(mailbox))
  router.post('/security/deletion', requireUser(), securityLimit, ...json, requestDeletion)
  router.use('/security', requireUser(), securityRouter)
  router.use('/cases', requireUser(), caseRouter)
  router.use('/admin/cases', requireUser('admin'), reviewRouter)
  router.use('/owner/properties', requireUser('property_owner'), ownerProperties)
  router.use('/notifications', requireUser(), notifications)
  router.use('/messages', requireUser(), messaging)
  router.use('/owner/requests', requireUser('property_owner'), ownerRequests)
  router.use('/admin', requireUser('admin'), adminRouter)
  router.use('/tenant/requests', requireUser('tenant'), tenantRequests)
  router.use('/tenant', requireUser('tenant'), tenantRouter)
  router.post(['/register', '/login', '/logout'], (request, _response, next) => {
    if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
    next()
  }, express.json({ limit: '8kb' }))

  router.post('/register', mutationLimit(8), async (request, response) => {
    const { fullName, email, phone, password, role } = registrationInput(request.body)
    if (await User.exists({ email })) throw new HttpError(409, 'An account already exists for this email.')
    const passwordHash = await hashPassword(password)
    let user
    try {
      user = await User.create({ fullName, email, phone, passwordHash, role })
    } catch (error) {
      if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
        throw new HttpError(409, 'An account already exists for this email.')
      }
      throw error
    }
    await issueSession(request, response, user)
    response.status(201).json({ user: publicUser(user) })
  })

  router.post('/login', mutationLimit(10, true), async (request, response) => {
    const { email, password } = loginInput(request.body)
    const user = await User.findOne({ email }).select('+passwordHash +credentialVersion')
    const matches = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash)
    if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect.')
    await issueSession(request, response, user)
    response.json({ user: publicUser(user) })
  })

  router.post('/logout', async (request, response) => {
    const claims = sessionClaims(request)
    if (claims) await AuthSession.deleteOne({ _id: claims.sessionId, userId: claims.userId })
    response.clearCookie(cookieName, cookieOptions()).status(204).end()
  })

  router.get('/me', requireUser(), (_request, response) => response.json({ user: response.locals.user }))
  router.get('/owner', requireUser('property_owner'), (_request, response) => response.json({ user: response.locals.user }))
  return router
}
