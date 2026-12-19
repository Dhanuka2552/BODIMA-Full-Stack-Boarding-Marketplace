import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import express, { type RequestHandler, type Response } from 'express'
import { HttpError } from '../http-error.js'
import { protectedLimit } from '../limits.js'
import { fields } from '../requests/validation.js'
import { hashPassword } from './password.js'
import { User } from './user.js'
import { readEmail, readPassword, strongPassword } from './validation.js'

export type TestMailbox = (email: string, token: string) => void
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const windowMs = 15 * 60_000
const options = { windowMs, legacyHeaders: false, message: { error: 'Too many attempts. Please try again later.' } }
const jsonOnly: RequestHandler = (req, _res, next) => {
  if (!req.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
  next()
}
export const json = [jsonOnly, express.json({ limit: '8kb' })]
export const securityRouter = express.Router()
export const securityLimit = protectedLimit('security', {
  ...options, limit: 6, keyGenerator: (_, res) => res.locals.user.id,
})

export async function confirmPassword(res: Response, input: unknown) {
  const password = readPassword(input)
  const user = await User.findById(res.locals.user.id).select('+passwordHash +credentialVersion')
  if (!user || (user.credentialVersion ?? 0) !== res.locals.version || !await bcrypt.compare(password, user.passwordHash)) {
    throw new HttpError(403, 'Your current password could not be confirmed.')
  }
  return user.passwordHash
}

function newPassword(body: Record<string, unknown>) {
  const value = strongPassword(body.password)
  if (value !== body.confirmPassword) throw new HttpError(400, 'Passwords do not match.')
  return value
}

// The same atomic write consumes any outstanding reset and revokes every previous JWT.
// Old session rows cannot authenticate and expire through their existing TTL index.
function change(passwordHash: string) {
  return { $set: { passwordHash }, $inc: { credentialVersion: 1 }, $unset: { resetDigest: 1, resetExpires: 1 } }
}

securityRouter.post('/password', securityLimit, ...json, async (req, res) => {
  const body = fields(req.body, ['currentPassword', 'password', 'confirmPassword'])
  const previous = await confirmPassword(res, body.currentPassword)
  const password = newPassword(body)
  if (password === body.currentPassword) throw new HttpError(400, 'Choose a different password.')
  const result = await User.updateOne({ _id: res.locals.user.id, passwordHash: previous }, change(await hashPassword(password)))
  if (!result.matchedCount) throw new HttpError(409, 'Account changed. Sign in again.')
  res.clearCookie('bodima_session', { path: '/api/auth', httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production' })
  res.sendStatus(204)
})

export function recoveryRouter(mailbox?: TestMailbox) {
  if (mailbox && (process.env.NODE_ENV !== 'test' || process.env.DEPLOYMENT_ENV)) {
    throw new Error('Test delivery is restricted to isolated tests.')
  }
  const router = express.Router()
  router.get('/', (_, res) => res.json({ available: Boolean(mailbox) }))
  router.post('/request', protectedLimit('recovery', { ...options, limit: 4 }), ...json, async (req, res) => {
    const email = readEmail(fields(req.body, ['email']).email)
    if (!mailbox) throw new HttpError(503, 'Recovery email is not enabled. No message was sent.')
    // Finish the same response before any account-specific lookup or delivery.
    res.status(202).json({ message: 'If the account is eligible, recovery instructions will be sent.' })
    const token = randomBytes(32).toString('hex')
    try {
      const user = await User.findOneAndUpdate({ email, role: { $in: ['tenant', 'property_owner'] } }, {
        $set: { resetDigest: digest(token), resetExpires: new Date(Date.now() + windowMs) },
      }).select('_id')
      if (user) await mailbox(email, token)
    } catch {
      console.warn('Recovery delivery unavailable.')
    }
  })
  router.post('/reset', protectedLimit('reset', { ...options, limit: 8 }), ...json, async (req, res) => {
    if (!mailbox) throw new HttpError(503, 'Recovery email is not enabled.')
    const body = fields(req.body, ['email', 'token', 'password', 'confirmPassword'])
    const email = readEmail(body.email)
    const invalid = new HttpError(400, 'The code is invalid or expired.')
    if (typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) throw invalid
    const passwordHash = await hashPassword(newPassword(body))
    const result = await User.updateOne({
      email, role: { $in: ['tenant', 'property_owner'] }, resetDigest: digest(body.token),
      resetExpires: { $gt: new Date() },
    }, change(passwordHash))
    if (!result.matchedCount) throw invalid
    res.sendStatus(204)
  })
  return router
}
