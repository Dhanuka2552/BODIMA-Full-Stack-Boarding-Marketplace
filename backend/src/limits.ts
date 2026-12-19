import { createHmac } from 'node:crypto'
import type { RequestHandler } from 'express'
import { rateLimit, type Options, type AugmentedRequest } from 'express-rate-limit'
import mongoose from 'mongoose'

type Counter = { _id: string, hits: number, expiresAt: Date }
type Policy = Partial<Options> & { windowMs: number, limit: number }
type Scope = 'gate' | 'login' | 'register' | 'owner' | 'tenant' | 'requests' | 'communication'
  | 'recovery' | 'reset' | 'security' | 'support' | 'review'

function counters() {
  const { db, readyState } = mongoose.connection
  if (!db || readyState !== 1) throw new Error('Counter database unavailable')
  return db.collection<Counter>('rate_counters')
}

export async function initializeCounters() {
  await counters().createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
}

// One staging process. Bound admission even when callers rotate addresses.
let tokens = 32
let last = performance.now()
function reserve() {
  const now = performance.now()
  tokens = Math.min(32, tokens + (now - last) / 100)
  last = now
  if (tokens < 1) throw new Error('Counter budget exhausted')
  tokens--
}

function slot(scope: Scope, key: string) {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error('Missing counter key')
  const digest = createHmac('sha256', secret).update('bodima:limits:v1:' + scope + ':' + key).digest()
  // Collisions share quota. Never evict an active counter on collision.
  return scope + ':' + (digest.readUInt16BE() % 16384)
}

function store(scope: Scope, { windowMs, limit }: Policy) {
  return {
    prefix: scope + ':',
    async increment(key: string) {
      reserve()
      const expired = { $lte: [{ $ifNull: ['$expiresAt', new Date(0)] }, '$$NOW'] }
      const row = await counters().findOneAndUpdate({ _id: slot(scope, key) }, [
        { $set: {
          hits: { $cond: [expired, 1, { $min: [limit + 1, { $add: ['$hits', 1] }] }] },
          expiresAt: { $cond: [expired, { $add: ['$$NOW', windowMs] }, '$expiresAt'] },
        } },
      ], { upsert: true, returnDocument: 'after', timeoutMS: 2000 })
      if (!row) throw new Error('Counter unavailable')
      return { totalHits: row.hits, resetTime: row.expiresAt }
    },
    // Refunds must match the original window, which Store.decrement lacks.
    decrement() { throw new Error('Use a window-specific refund') },
    resetKey() { throw new Error('Manual reset disabled') },
  }
}

export function protectedLimit(scope: Scope, policy: Policy): RequestHandler {
  const local = rateLimit(policy)
  const shared = rateLimit({
    ...policy, store: store(scope, policy), skipSuccessfulRequests: false,
    requestPropertyName: 'sharedLimit',
  })
  return (req, res, next) => local(req, res, error => {
    if (error || process.env.NODE_ENV !== 'production') return next(error)
    res.removeHeader('RateLimit')
    res.removeHeader('RateLimit-Policy')
    void shared(req, res, failure => {
      if (failure) {
        res.set('Retry-After', '5').status(503).json({ error: 'Temporarily unavailable.' })
        return
      }
      if (policy.skipSuccessfulRequests) {
        const { key, resetTime } = (req as AugmentedRequest).sharedLimit
        res.once('finish', () => {
          if (res.statusCode >= 400) return
          // On failure retain the charge until expiry.
          void Promise.resolve().then(() => counters().updateOne(
            { _id: slot(scope, key), expiresAt: resetTime, hits: { $gt: 0 } },
            { $inc: { hits: -1 } }, { timeoutMS: 2000 },
          )).catch(() => console.warn('Rate limit refund unavailable'))
        })
      }
      next()
    })
  })
}
