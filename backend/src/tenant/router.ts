import bcrypt from 'bcrypt'
import express from 'express'
import { protectedLimit } from '../limits.js'
import mongoose from 'mongoose'
import { User } from '../auth/user.js'
import { profileInput } from '../auth/validation.js'
import { HttpError } from '../http-error.js'
import { Property, publicVisibility } from '../property.js'
import { publicFields } from '../public-search.js'

export const tenantRouter = express.Router()

const favoriteLimit = 200
const recentLimit = 10
const profileLimit = protectedLimit('tenant', {
  windowMs: 15 * 60_000,
  limit: 10,
  keyGenerator: (_request, response) => response.locals.user.id,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many profile update attempts. Try again in 15 minutes.' },
})

function propertyId(value: string) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid property ID.')
  return new mongoose.Types.ObjectId(value)
}

async function requirePublicProperty(id: mongoose.Types.ObjectId) {
  if (!await Property.exists({ _id: id, ...publicVisibility })) {
    throw new HttpError(404, 'This property is no longer available.')
  }
}

tenantRouter.get('/profile', (_request, response) => response.json({ user: response.locals.user }))

tenantRouter.patch('/profile', profileLimit, (request, _response, next) => {
  if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
  next()
}, express.json({ limit: '8kb' }), async (request, response) => {
  const { profile, currentPassword } = profileInput(request.body)
  const { id, email, role } = response.locals.user
  if (profile.email !== email) {
    const account = await User.findOne({ _id: id, email, role }).select('+passwordHash')
    if (!account || !currentPassword || !await bcrypt.compare(currentPassword, account.passwordHash)) {
      throw new HttpError(403, 'Enter your current password to change your email.')
    }
  }
  try {
    const updated = await User.findOneAndUpdate({
      _id: id, email, role, $expr: { $eq: [{ $ifNull: ['$credentialVersion', 0] }, response.locals.version] },
    }, {
      $set: profile,
      ...(profile.email !== email && { $unset: { resetDigest: 1, resetExpires: 1 } }),
    }, { returnDocument: 'after', runValidators: true })
    if (!updated) throw new HttpError(409, 'Your profile changed. Reload and try again.')
    response.json({ user: { id, role, fullName: updated.fullName, email: updated.email, phone: updated.phone } })
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, 'An account already exists for this email.')
    }
    throw error
  }
})

tenantRouter.get('/activity', async (_request, response) => {
  const account = await User.findOne({ _id: response.locals.user.id, role: 'tenant' })
    .select('favoriteProperties recentlyViewedProperties').lean()
  if (!account) throw new HttpError(401, 'Sign in to continue.')
  const favorites = account.favoriteProperties ?? []
  const recent = account.recentlyViewedProperties ?? []
  const properties = await Property.find({ _id: { $in: [...favorites, ...recent] }, ...publicVisibility })
    .select(publicFields).lean()
  const byId = new Map(properties.map(property => [String(property._id), property]))
  response.json({
    favorites: favorites.map(id => ({ id: String(id), property: byId.get(String(id)) ?? null })),
    recent: recent.flatMap(id => {
      const property = byId.get(String(id))
      return property ? [property] : []
    }),
  })
})

tenantRouter.post('/favorites/:id', async (request, response) => {
  const id = propertyId(request.params.id)
  const account = { _id: response.locals.user.id, role: 'tenant' as const }
  if (!await User.exists({ ...account, favoriteProperties: id })) {
    await requirePublicProperty(id)
    const result = await User.updateOne({
      ...account,
      [`favoriteProperties.${favoriteLimit - 1}`]: { $exists: false },
    }, { $addToSet: { favoriteProperties: id } })
    if (!result.matchedCount && !await User.exists({ ...account, favoriteProperties: id })) {
      throw new HttpError(409, `You can save up to ${favoriteLimit} properties. Remove a saved property first.`)
    }
  }
  response.status(204).end()
})

tenantRouter.delete('/favorites/:id', async (request, response) => {
  await User.updateOne({ _id: response.locals.user.id, role: 'tenant' }, {
    $pull: { favoriteProperties: propertyId(request.params.id) },
  })
  response.status(204).end()
})

tenantRouter.post('/recent/:id', async (request, response) => {
  const id = propertyId(request.params.id)
  await requirePublicProperty(id)
  await User.updateOne({ _id: response.locals.user.id, role: 'tenant' }, [{
    $set: {
      recentlyViewedProperties: {
        $slice: [{
          $concatArrays: [[id], { $filter: {
            input: { $ifNull: ['$recentlyViewedProperties', []] },
            cond: { $ne: ['$$this', id] },
          } }],
        }, recentLimit],
      },
    },
  }], { updatePipeline: true })
  response.status(204).end()
})
