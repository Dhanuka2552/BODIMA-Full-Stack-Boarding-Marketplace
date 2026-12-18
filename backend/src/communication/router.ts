import express, { type RequestHandler } from 'express'
import { protectedLimit } from '../limits.js'
import { HttpError } from '../http-error.js'
import { Property } from '../property.js'
import { Inquiry } from '../requests/models.js'
import { fields, historyPage, messageText, objectId } from '../requests/validation.js'
import { notificationEvent } from './events.js'
import { Message, Notification } from './models.js'

export const notifications = express.Router()
export const messaging = express.Router()

const pageSize = 15
const messagePageSize = 20
const jsonOnly: RequestHandler = (request, _response, next) => {
  if (!request.is('application/json')) return next(new HttpError(415, 'Send an application/json body.'))
  next()
}
const json = [jsonOnly, express.json({ limit: '16kb' })]
const sendLimit = protectedLimit('communication', {
  windowMs: 60_000,
  limit: 20,
  keyGenerator: (_request, response) => response.locals.user.id,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many messages. Try again in a minute.' },
})

notifications.get('/', async (request, response) => {
  const recipientId = objectId(response.locals.user.id)
  const page = historyPage(request.query.page)
  const [items, unread, total] = await Promise.all([
    Notification.find({ recipientId }).select('type title description href createdAt readAt')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Notification.countDocuments({ recipientId, readAt: null }),
    Notification.countDocuments({ recipientId }),
  ])
  response.json({ items, unread, total, page, pageSize })
})

notifications.patch('/read-all', async (_request, response) => {
  await Notification.updateMany({ recipientId: objectId(response.locals.user.id), readAt: null }, { $set: { readAt: new Date() } })
  response.status(204).end()
})

notifications.patch('/:id/read', async (request, response) => {
  const filter = { _id: objectId(request.params.id), recipientId: objectId(response.locals.user.id) }
  const result = await Notification.updateOne({ ...filter, readAt: null }, { $set: { readAt: new Date() } })
  if (!result.matchedCount && !await Notification.exists(filter)) throw new HttpError(404, 'Notification not found.')
  response.status(204).end()
})

function participant(user: { id: string; role: string }) {
  const id = objectId(user.id)
  if (user.role === 'tenant') return { tenantId: id }
  if (user.role === 'property_owner') return { ownerId: id }
  throw new HttpError(403, 'Your account cannot access conversations.')
}

async function conversation(id: unknown, user: { id: string; role: string }) {
  const inquiry = await Inquiry.findOne({ _id: objectId(id), ...participant(user) }).lean()
  if (!inquiry) throw new HttpError(404, 'Conversation not found.')
  return inquiry
}

async function propertyExists(thread: { propertyId: ReturnType<typeof objectId>; ownerId: ReturnType<typeof objectId> }) {
  return !!await Property.exists({ _id: thread.propertyId, ownerId: thread.ownerId })
}

messaging.get('/', async (request, response) => {
  const user = response.locals.user
  const filter = participant(user)
  const page = historyPage(request.query.page)
  const recipientId = objectId(user.id)
  const [threads, total, unread] = await Promise.all([
    Inquiry.find(filter).select('propertyTitle respondedAt createdAt')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Inquiry.countDocuments(filter),
    Message.countDocuments({ recipientId, readAt: null }),
  ])
  const counts = await Message.aggregate<{ _id: ReturnType<typeof objectId>; count: number }>([
    { $match: { recipientId, readAt: null, inquiryId: { $in: threads.map(thread => thread._id) } } },
    { $group: { _id: '$inquiryId', count: { $sum: 1 } } },
  ])
  const byThread = new Map(counts.map(row => [String(row._id), row.count]))
  response.json({ items: threads.map(thread => ({ ...thread, unread: byThread.get(String(thread._id)) ?? 0 })), total, unread, page, pageSize })
})

messaging.get('/:id', async (request, response) => {
  const user = response.locals.user
  const thread = await conversation(request.params.id, user)
  const before = request.query.before === undefined ? undefined : objectId(request.query.before)
  const boundary = before ? await Message.findOne({ _id: before, inquiryId: thread._id }).select('createdAt').lean() : undefined
  if (before && !boundary) throw new HttpError(404, 'Message page not found.')
  const filter = boundary ? { $or: [
    { createdAt: { $lt: boundary.createdAt } },
    { createdAt: boundary.createdAt, _id: { $lt: boundary._id } },
  ] } : {}
  const [rows, exists, unread] = await Promise.all([
    Message.find({ inquiryId: thread._id, ...filter }).select('senderId text createdAt readAt')
      .sort({ createdAt: -1, _id: -1 }).limit(messagePageSize + 1).lean(),
    propertyExists(thread),
    Message.countDocuments({ inquiryId: thread._id, recipientId: objectId(user.id), readAt: null }),
  ])
  const page = rows.slice(0, messagePageSize)
  response.json({
    id: thread._id, propertyTitle: thread.propertyTitle, createdAt: thread.createdAt,
    question: thread.message, reply: thread.response, respondedAt: thread.respondedAt,
    canReply: user.role === 'property_owner' && !thread.respondedAt,
    canSend: exists && !!thread.respondedAt,
    propertyExists: exists,
    unread,
    next: rows.length > messagePageSize ? page.at(-1)?._id : null,
    messages: page.reverse().map(row => ({
      id: row._id, text: row.text, createdAt: row.createdAt, mine: String(row.senderId) === user.id, readAt: row.readAt,
    })),
  })
})

messaging.post('/:id/messages', sendLimit, ...json, async (request, response) => {
  const user = response.locals.user
  const thread = await conversation(request.params.id, user)
  const input = fields(request.body, ['text'])
  const text = messageText(input.text, 'message', 2000, true)
  if (!thread.respondedAt || !await propertyExists(thread)) throw new HttpError(409, 'This conversation is not open for follow-up messages.')
  const recipientId = user.role === 'tenant' ? thread.ownerId : thread.tenantId
  const event = notificationEvent('message_received', recipientId, thread.propertyTitle, `/messages/${thread._id}`)
  const message = await Message.create({ inquiryId: thread._id, senderId: objectId(user.id), recipientId, text, notificationEvents: [event] })
  response.status(201).json({ id: message.id })
})

messaging.patch('/:id/read', ...json, async (request, response) => {
  const user = response.locals.user
  const thread = await conversation(request.params.id, user)
  const input = fields(request.body, ['ids'])
  if (!Array.isArray(input.ids) || input.ids.length < 1 || input.ids.length > messagePageSize) {
    throw new HttpError(400, 'Send up to 20 displayed message IDs.')
  }
  const ids = input.ids.map(objectId)
  await Message.updateMany({ _id: { $in: ids }, inquiryId: thread._id, recipientId: objectId(user.id), readAt: null }, { $set: { readAt: new Date() } })
  response.status(204).end()
})
