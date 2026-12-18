import express, { type RequestHandler } from 'express'
import { protectedLimit } from '../limits.js'
import mongoose from 'mongoose'
import { User } from '../auth/user.js'
import { notificationEvent } from '../communication/events.js'
import { HttpError } from '../http-error.js'
import { Property, publicVisibility } from '../property.js'
import { Booking, Inquiry, bookingStatuses } from './models.js'
import { bookingInput, fields, historyPage, messageText, objectId, rentalDays, today } from './validation.js'

export const tenantRequests = express.Router()
export const ownerRequests = express.Router()
const pageSize = 12
const eligible = { ...publicVisibility, isDemo: false }

const jsonOnly: RequestHandler = (request, _response, next) => {
  if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
  next()
}
const json = [jsonOnly, express.json({ limit: '8kb' })]
const mutationLimit = protectedLimit('requests', {
  windowMs: 15 * 60_000,
  limit: 40,
  keyGenerator: (_request, response) => response.locals.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Try again in 15 minutes.' },
})

async function publicProperty(value: unknown) {
  const property = await Property.findOne({ _id: objectId(value), ...eligible, ownerId: { $ne: null } })
    .select('ownerId title').lean()
  if (!property?.ownerId || !await User.exists({ _id: property.ownerId, role: 'property_owner' })) {
    throw new HttpError(404, 'This property is unavailable for bookings and inquiries.')
  }
  return { propertyId: property._id, ownerId: property.ownerId, propertyTitle: property.title }
}

function duplicate(error: unknown) {
  return error instanceof mongoose.mongo.MongoServerError && error.code === 11000
}

for (const [router, owner] of [[tenantRequests, false], [ownerRequests, true]] as const) {
  router.get('/bookings', async (request, response) => {
    const page = historyPage(request.query.page)
    const scope = owner ? { ownerId: objectId(response.locals.user.id) } : { tenantId: objectId(response.locals.user.id) }
    const target = request.query.booking === undefined ? undefined : objectId(request.query.booking)
    const filter = target ? { ...scope, _id: target } : scope
    const [rows, statusCounts] = await Promise.all([
      Booking.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Booking.aggregate<{ _id: typeof bookingStatuses[number]; count: number }>([
        { $match: filter }, { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ])
    const counts = { pending: 0, accepted: 0, rejected: 0, cancelled: 0 }
    for (const { _id, count } of statusCounts) counts[_id] = count
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
    const [available, contacts] = owner && rows.length ? await Promise.all([
      Property.find({ _id: { $in: rows.map(row => row.propertyId) }, ...scope, ...eligible }).select('_id').lean(),
      User.find({ _id: { $in: rows.map(row => row.tenantId) }, role: 'tenant' }).select('fullName email').lean(),
    ]) : [[], []]
    const availableIds = new Set(available.map(row => String(row._id)))
    const contactById = new Map(contacts.map(row => [String(row._id), row]))
    const currentDate = today()
    const items = rows.map(row => {
      const { _id, propertyTitle, moveIn, moveOut, durationMonths, message, status, rejectionReason, decidedAt, createdAt } = row
      const tenant = contactById.get(String(row.tenantId))
      return {
        id: _id, propertyTitle, moveIn, moveOut, durationMonths, message, status, rejectionReason, decidedAt, createdAt,
        ...(owner && {
          canAccept: status === 'pending' && moveIn >= currentDate && availableIds.has(String(row.propertyId)),
          tenant: tenant ? { name: tenant.fullName, ...(status === 'accepted' && { email: tenant.email }) } : null,
        }),
      }
    })
    response.json({ items, counts, total, page, pageSize })
  })

  router.get('/inquiries', async (request, response) => {
    const page = historyPage(request.query.page)
    const scope = owner ? { ownerId: response.locals.user.id } : { tenantId: response.locals.user.id }
    const [rows, total] = await Promise.all([
      Inquiry.find(scope).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      Inquiry.countDocuments(scope),
    ])
    const items = rows.map(({ _id, propertyTitle, message, response, respondedAt, createdAt }) => ({
      id: _id, propertyTitle, message, response, respondedAt, createdAt,
    }))
    response.json({ items, total, page, pageSize })
  })
}

tenantRequests.post('/bookings/:propertyId', mutationLimit, ...json, async (request, response) => {
  const input = bookingInput(request.body)
  const property = await publicProperty(request.params.propertyId)
  const tenantId = objectId(response.locals.user.id)
  await Booking.updateMany({ tenantId, propertyId: property.propertyId, status: 'accepted', active: true, moveOut: { $lte: today() } },
    { $unset: { active: 1 } }, { timestamps: false })
  try {
    const id = new mongoose.Types.ObjectId()
    const event = notificationEvent('booking_requested', property.ownerId, property.propertyTitle, `/owner?booking=${id}#booking-requests`)
    const booking = await Booking.create({ _id: id, ...property, ...input, tenantId, active: true, notificationEvents: [event] })
    response.status(201).json({ id: booking.id, status: booking.status })
  } catch (error) {
    if (duplicate(error)) throw new HttpError(409, 'You already have an active request for this property.')
    throw error
  }
})

tenantRequests.post('/bookings/:id/cancel', mutationLimit, async (request, response) => {
  const scope = { _id: objectId(request.params.id), tenantId: response.locals.user.id }
  const booking = await Booking.findOne(scope).select('ownerId propertyTitle status').lean()
  if (!booking) throw new HttpError(404, 'Booking request not found.')
  const event = notificationEvent('booking_cancelled', booking.ownerId, booking.propertyTitle, `/owner?booking=${scope._id}#booking-requests`)
  const result = await Booking.updateOne({ ...scope, status: 'pending' },
    { $set: { status: 'cancelled', decidedAt: new Date() }, $unset: { active: 1 }, $push: { notificationEvents: event } })
  if (!result.matchedCount) {
    throw new HttpError(409, 'Only pending requests can be cancelled.')
  }
  response.status(204).end()
})

ownerRequests.patch('/bookings/:id', mutationLimit, ...json, async (request, response) => {
  const input = fields(request.body, ['action', 'reason'])
  const { action } = input
  if ((action !== 'accept' && action !== 'reject') || (action === 'accept' && input.reason !== undefined)) {
    throw new HttpError(400, 'Choose a valid booking decision.')
  }
  const reason = messageText(input.reason, 'rejection reason', 500)
  const scope = { _id: objectId(request.params.id), ownerId: objectId(response.locals.user.id) }
  const booking = await Booking.findOne(scope).lean()
  if (!booking) throw new HttpError(404, 'Booking request not found.')
  if (booking.status !== 'pending') throw new HttpError(409, 'Only pending requests can be reviewed.')
  if (action === 'accept' && (booking.moveIn < today() || !await Property.exists({
    _id: booking.propertyId, ownerId: scope.ownerId, ...eligible,
  }))) {
    throw new HttpError(409, 'This listing or move-in date is no longer available for acceptance.')
  }
  const decision = action === 'accept'
    ? { $set: { status: 'accepted', decidedAt: new Date(), reservedDays: rentalDays(booking.moveIn, booking.moveOut) } }
    : { $set: { status: 'rejected', decidedAt: new Date(), ...(reason && { rejectionReason: reason }) }, $unset: { active: 1 } }
  try {
    const event = notificationEvent(action === 'accept' ? 'booking_accepted' : 'booking_rejected', booking.tenantId,
      booking.propertyTitle, `/tenant?booking=${booking._id}#my-bookings`)
    const result = await Booking.updateOne({ ...scope, status: 'pending' }, { ...decision, $push: { notificationEvents: event } }, { runValidators: true })
    if (!result.matchedCount) throw new HttpError(409, 'The request was already updated. Refresh and try again.')
  } catch (error) {
    if (duplicate(error)) throw new HttpError(409, 'An accepted booking already overlaps these dates.')
    throw error
  }
  response.status(204).end()
})

tenantRequests.post('/inquiries/:propertyId', mutationLimit, ...json, async (request, response) => {
  const input = fields(request.body, ['message'])
  const message = messageText(input.message, 'inquiry', 2000, true)
  const property = await publicProperty(request.params.propertyId)
  const id = new mongoose.Types.ObjectId()
  const event = notificationEvent('inquiry_received', property.ownerId, property.propertyTitle, `/messages/${id}`)
  const inquiry = await Inquiry.create({ _id: id, ...property, tenantId: response.locals.user.id, message, notificationEvents: [event] })
  response.status(201).json({ id: inquiry.id })
})

ownerRequests.patch('/inquiries/:id', mutationLimit, ...json, async (request, response) => {
  const input = fields(request.body, ['response'])
  const reply = messageText(input.response, 'response', 2000, true)
  const scope = { _id: objectId(request.params.id), ownerId: response.locals.user.id }
  const inquiry = await Inquiry.findOne(scope).select('tenantId propertyTitle').lean()
  if (!inquiry) throw new HttpError(404, 'Inquiry not found.')
  const event = notificationEvent('inquiry_replied', inquiry.tenantId, inquiry.propertyTitle, `/messages/${scope._id}`)
  const result = await Inquiry.updateOne({ ...scope, respondedAt: { $exists: false } },
    { $set: { response: reply, respondedAt: new Date() }, $push: { notificationEvents: event } }, { runValidators: true })
  if (!result.matchedCount) {
    throw new HttpError(409, 'This inquiry already has a response.')
  }
  response.status(204).end()
})
