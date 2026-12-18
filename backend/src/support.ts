import express, { type RequestHandler } from 'express'
import mongoose, { Schema, model } from 'mongoose'
import { confirmPassword, json } from './auth/security.js'
import { HttpError } from './http-error.js'
import { protectedLimit } from './limits.js'
import { Property, publicVisibility } from './property.js'
import { Inquiry } from './requests/models.js'
import { fields, historyPage, messageText, objectId } from './requests/validation.js'

const kinds = ['property', 'user', 'support', 'deletion'] as const
const schema = new Schema({
  requester: { type: Schema.Types.ObjectId, required: true },
  kind: { type: String, enum: kinds, required: true },
  details: { type: String, maxlength: 1500 },
  propertyId: Schema.Types.ObjectId,
  inquiryId: Schema.Types.ObjectId,
  subject: Schema.Types.ObjectId,
  status: { type: String, enum: ['open', 'resolved', 'referred', 'declined', 'withdrawn'], default: 'open', required: true },
  response: { type: String, maxlength: 1000 },
  reviewer: Schema.Types.ObjectId,
  decidedAt: Date,
}, { timestamps: true, collection: 'support_cases' })
schema.index({ requester: 1, createdAt: -1, _id: -1 })
schema.index({ status: 1, createdAt: -1, _id: -1 })
schema.index({ requester: 1 }, { unique: true, partialFilterExpression: { kind: 'deletion', status: 'open' } })
export const SupportCase = model('SupportCase', schema)
export const caseRouter = express.Router()
export const reviewRouter = express.Router()
const limit = (scope: 'review' | 'support') => protectedLimit(scope, {
  windowMs: 900000, limit: scope === 'review' ? 6 : 10, legacyHeaders: false,
  keyGenerator: (_, res) => res.locals.user.id,
  message: { error: 'Too many attempts. Try again later.' },
})

function list(admin: boolean): RequestHandler {
  return async (req, res) => {
    const page = historyPage(req.query.page)
    const pageSize = 10
    const filter = admin ? { status: 'open' as const } : { requester: res.locals.user.id }
    const [items, total] = await Promise.all([
      SupportCase.find(filter).select(admin ? '-__v' : 'kind details status response createdAt decidedAt')
        .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
      SupportCase.countDocuments(filter),
    ])
    res.json({ items, total, page, pageSize })
  }
}
caseRouter.get('/', list(false))
reviewRouter.get('/', list(true))

const supportLimit = limit('support')
caseRouter.post('/', supportLimit, ...json, async (req, res) => {
  const { kind, details, reference } = fields(req.body, ['kind', 'details', 'reference'])
  if (kind !== 'property' && kind !== 'user' && kind !== 'support') throw new HttpError(400, 'Choose a request type.')
  const requester = objectId(res.locals.user.id)
  const text = messageText(details, 'description', 1500, true)
  let propertyId, inquiryId, subject
  if (kind === 'property') {
    const property = await Property.findOne({ _id: objectId(reference), ...publicVisibility }).select('ownerId')
    if (!property) throw new HttpError(404, 'Listing unavailable. Please contact support.')
    propertyId = property._id
    subject = property.ownerId
  } else if (kind === 'user' && reference !== undefined) {
    const thread = await Inquiry.findOne({
      _id: objectId(reference), $or: [{ ownerId: requester }, { tenantId: requester }],
    }).select('ownerId tenantId')
    if (!thread) throw new HttpError(404, 'Conversation not found.')
    inquiryId = thread._id
    subject = thread.ownerId.equals(requester) ? thread.tenantId : thread.ownerId
  }
  const result = await SupportCase.create({ kind, requester, details: text, propertyId, inquiryId, subject })
  res.status(201).json({ id: result.id })
})

export const requestDeletion: RequestHandler = async (req, res) => {
  if (res.locals.user.role === 'admin') throw new HttpError(403, 'Administrator removal requires an independent review.')
  const body = fields(req.body, ['currentPassword', 'confirm'])
  if (body.confirm !== true) throw new HttpError(400, 'Confirm the request first.')
  await confirmPassword(res, body.currentPassword)
  try {
    const result = await SupportCase.create({ requester: res.locals.user.id, kind: 'deletion' })
    res.status(201).json({ id: result.id })
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, 'You already have an open deletion request.')
    }
    throw error
  }
}

caseRouter.patch('/:id/withdraw', supportLimit, ...json, async (req, res) => {
  const result = await SupportCase.updateOne({
    _id: objectId(req.params.id), requester: res.locals.user.id, kind: 'deletion', status: 'open',
  }, { $set: { status: 'withdrawn', decidedAt: new Date() } })
  if (!result.matchedCount) throw new HttpError(409, 'Open request not found.')
  res.sendStatus(204)
})

reviewRouter.patch('/:id', limit('review'), ...json, async (req, res) => {
  const { status, response, currentPassword } = fields(req.body, ['status', 'response', 'currentPassword'])
  if (typeof status !== 'string' || !['resolved', 'declined', 'referred'].includes(status)) {
    throw new HttpError(400, 'Choose a review outcome.')
  }
  const reply = messageText(response, 'reply', 1000, true)
  await confirmPassword(res, currentPassword)
  const reviewer = objectId(res.locals.user.id)
  const result = await SupportCase.updateOne({
    _id: objectId(req.params.id), status: 'open', requester: { $ne: reviewer }, subject: { $ne: reviewer },
    ...(status === 'resolved' && { kind: { $ne: 'deletion' } }),
  }, { $set: { status, response: reply, reviewer, decidedAt: new Date() } }, { runValidators: true })
  if (!result.matchedCount) throw new HttpError(409, 'Case changed or this decision is not permitted.')
  res.sendStatus(204)
})
