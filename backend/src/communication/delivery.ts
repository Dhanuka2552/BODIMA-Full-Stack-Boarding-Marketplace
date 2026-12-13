import mongoose from 'mongoose'
import type { NotificationEvent } from './events.js'
import { Notification } from './models.js'

interface EventSource {
  _id: mongoose.Types.ObjectId
  notificationEvents: NotificationEvent[]
}
type CollectionName = 'properties' | 'bookings' | 'inquiries' | 'messages'
const collections: CollectionName[] = ['properties', 'bookings', 'inquiries', 'messages']

function source(name: CollectionName) {
  return mongoose.connection.db!.collection<EventSource>(name)
}

async function deliver(name: CollectionName, row: EventSource) {
  for (const event of row.notificationEvents) {
    try {
      await Notification.updateOne({ _id: event._id }, { $setOnInsert: event }, { upsert: true })
    } catch (error) {
      // A parallel worker may have won the same upsert. Its copy is already durable.
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error
    }
    await source(name).updateOne({ _id: row._id }, { $pull: { notificationEvents: { _id: event._id } } })
  }
}

export async function deliverPropertyEvents(id: mongoose.Types.ObjectId) {
  const property = await source('properties').findOne({ _id: id, 'notificationEvents._id': { $exists: true } }, {
    projection: { notificationEvents: 1 },
  })
  if (property) await deliver('properties', property)
}

export async function deliverQueuedNotifications() {
  const outcomes = await Promise.allSettled(collections.map(async name => {
    const rows = await source(name).find({ 'notificationEvents._id': { $exists: true } }).project<EventSource>({ notificationEvents: 1 })
      .sort({ 'notificationEvents._id': 1 }).limit(100).toArray()
    const batch = await Promise.allSettled(rows.map(row => deliver(name, row)))
    return batch.every(result => result.status === 'fulfilled')
  }))
  return outcomes.every(result => result.status === 'fulfilled' && result.value)
}

export function startNotificationDelivery() {
  let running: Promise<void> | undefined
  function tick() {
    if (running) return
    running = deliverQueuedNotifications().then(ok => {
      if (!ok) console.warn('Some notifications could not be delivered. They will be retried.')
    }).catch(() => {
      console.warn('Notification delivery unavailable. Retrying.')
    }).finally(() => { running = undefined })
  }
  tick()
  const timer = setInterval(tick, 3000).unref()
  return async () => {
    clearInterval(timer)
    await running
  }
}
