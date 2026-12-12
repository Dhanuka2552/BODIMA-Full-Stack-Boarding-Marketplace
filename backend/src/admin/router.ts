import express from 'express'
import { notificationEvent } from '../communication/events.js'
import mongoose, { type QueryFilter, type InferSchemaType } from 'mongoose'
import { roles, User } from '../auth/user.js'
import { HttpError } from '../http-error.js'
import { sendImage } from '../owner/images.js'
import { Property } from '../property.js'

type PropertyFilter = QueryFilter<InferSchemaType<typeof Property.schema>>
type UserFilter = QueryFilter<InferSchemaType<typeof User.schema>>

const userFields = 'fullName email phone role createdAt'
const pageSize = 20
const statuses = new Map([
  ['pending', 'pending'], ['approved', 'published'], ['rejected', 'rejected'],
  ['draft', 'draft'], ['archived', 'archived'],
] as const)
type StatusFilter = 'pending' | 'approved' | 'rejected' | 'draft' | 'archived'

function readQuery(value: unknown, label: string, maxLength: number) {
  if (value === undefined) return ''
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `Invalid ${label}.`)
  }
  return value.trim()
}

function pageNumber(value: unknown) {
  const page = readQuery(value, 'page', 4)
  if (page && !/^[1-9]\d{0,3}$/.test(page)) throw new HttpError(400, 'Invalid page.')
  return page ? Number(page) : 1
}

function propertyId(value: unknown) {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid property ID.')
  return value
}

function decision(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'A review decision is required.')
  const { action, reason, revision } = body as Record<string, unknown>
  if (action !== 'approve' && action !== 'reject') throw new HttpError(400, 'Choose approve or reject.')
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) {
    throw new HttpError(400, 'The property revision is required.')
  }
  const rejectionReason = typeof reason === 'string' ? reason.trim() : ''
  if (action === 'reject' && (!rejectionReason || rejectionReason.length > 500)) {
    throw new HttpError(400, 'Enter a rejection reason using 1 to 500 characters.')
  }
  return { action, rejectionReason, revision }
}

export const adminRouter = express.Router()
adminRouter.patch('/properties/:id/review', (request, _response, next) => {
  if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
  next()
}, express.json({ limit: '8kb' }), async (request, response) => {
  const { action, rejectionReason, revision } = decision(request.body)
  const filter = { _id: propertyId(request.params.id), isDemo: false, ownerId: { $ne: null } }
  const property = await Property.findOne(filter).select('ownerId title').lean()
  if (!property?.ownerId) throw new HttpError(404, 'Submitted property not found.')
  const event = notificationEvent(action === 'approve' ? 'property_approved' : 'property_rejected', property.ownerId,
    property.title, `/owner#property-${property._id}`)
  const result = await Property.findOneAndUpdate(
    { ...filter, status: 'pending', __v: revision },
    {
      $set: {
        status: action === 'approve' ? 'published' : 'rejected',
        reviewedAt: new Date(), reviewedBy: response.locals.user.id,
        ...(action === 'reject' ? { rejectionReason } : {}),
      },
      ...(action === 'approve' ? { $unset: { rejectionReason: 1 } } : {}),
      $inc: { __v: 1 },
      $push: { notificationEvents: event },
    },
    { returnDocument: 'after', runValidators: true, projection: 'status rejectionReason reviewedAt' },
  )

  if (!result) {
    if (!await Property.exists(filter)) throw new HttpError(404, 'Submitted property not found.')
    throw new HttpError(409, 'This submission changed or has already been reviewed. Refresh it before continuing.')
  }
  response.json(result)
})

adminRouter.get('/stats', async (_request, response) => {
  const [users, tenants, propertyOwners, totalProperties, pending, approved, rejected, available, occupied] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: 'tenant' }), User.countDocuments({ role: 'property_owner' }),
    Property.countDocuments(), Property.countDocuments({ status: 'pending' }),
    Property.countDocuments({ status: 'published' }), Property.countDocuments({ status: 'rejected' }),
    Property.countDocuments({ isAvailable: true }), Property.countDocuments({ isAvailable: false }),
  ])
  response.json({ users, tenants, propertyOwners, totalProperties, pending, approved, rejected, available, occupied })
})

adminRouter.get('/properties', async (request, response) => {
  const page = pageNumber(request.query.page)
  const status = readQuery(request.query.status, 'property status', 20)
  const filter: PropertyFilter = {}
  if (status) {
    const databaseStatus = statuses.get(status as StatusFilter)
    if (!databaseStatus) throw new HttpError(400, 'Invalid property status.')
    filter.status = databaseStatus
  }
  const [properties, total] = await Promise.all([
    Property.find(filter).select('title location status isAvailable isDemo updatedAt')
      .sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Property.countDocuments(filter),
  ])
  response.json({ items: properties, total, page, pageSize })
})

adminRouter.get('/properties/:id', async (request, response) => {
  const property = await Property.findById(propertyId(request.params.id))
    .select('title description address location monthlyRent securityDeposit roomType genderPreference amenities nearbyUniversities contact isAvailable status isDemo images ownerId rejectionReason reviewedAt updatedAt __v')
    .lean()
  if (!property) throw new HttpError(404, 'Property not found.')
  const { ownerId, images, __v, ...details } = property
  const owner = ownerId ? await User.findById(ownerId).select(userFields).lean() : null
  response.json({
    ...details,
    revision: __v ?? 0,
    owner,
    images: images.map(image => ({
      alt: image.alt,
      src: image.filename ? `/api/auth/admin/properties/${property._id}/images/${image.filename}` : image.src,
    })),
  })
})

adminRouter.get('/properties/:id/images/:filename', async (request, response) => {
  const { id, filename } = request.params
  if (!await Property.exists({ _id: propertyId(id), 'images.filename': filename })) throw new HttpError(404, 'Image not found.')
  await sendImage(response, filename)
})

adminRouter.get('/users', async (request, response) => {
  const page = pageNumber(request.query.page)
  const role = readQuery(request.query.role, 'user role', 20)
  const search = readQuery(request.query.search, 'search term', 100)
  const filter: UserFilter = {}
  if (role) {
    const choice = roles.find(option => option === role)
    if (!choice) throw new HttpError(400, 'Invalid user role.')
    filter.role = choice
  }
  if (search) {
    const term = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    filter.$or = [{ fullName: term }, { email: term }, { phone: term }]
  }
  const [users, total] = await Promise.all([
    User.find(filter).select(userFields).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    User.countDocuments(filter),
  ])
  response.json({ items: users, total, page, pageSize })
})
