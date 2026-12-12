import { Schema, Types } from 'mongoose'

const summaries = {
  booking_requested: ['New booking request', 'A tenant requested a booking for'],
  booking_accepted: ['Booking accepted', 'The owner accepted your booking for'],
  booking_rejected: ['Booking rejected', 'The owner rejected your booking for'],
  booking_cancelled: ['Booking cancelled', 'A tenant cancelled a booking request for'],
  inquiry_received: ['New property inquiry', 'A tenant sent an inquiry about'],
  inquiry_replied: ['Inquiry reply', 'The owner replied to your inquiry about'],
  message_received: ['New message', 'You have a new message about'],
  property_approved: ['Property approved', 'An administrator approved'],
  property_rejected: ['Property rejected', 'An administrator rejected'],
} as const

type EventType = keyof typeof summaries

export interface NotificationEvent {
  _id: Types.ObjectId
  recipientId: Types.ObjectId
  type: EventType
  title: string
  description: string
  href: string
  createdAt: Date
}

export const eventFields = {
  recipientId: { type: Schema.Types.ObjectId, required: true },
  type: { type: String, enum: Object.keys(summaries), required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  href: { type: String, required: true },
  createdAt: { type: Date, required: true },
} as const

export const eventSchema = new Schema<NotificationEvent>(eventFields)

export function notificationEvent(type: EventType, recipientId: Types.ObjectId, propertyTitle: string, href: string): NotificationEvent {
  const [title, summary] = summaries[type]
  return { _id: new Types.ObjectId(), recipientId, type, title, description: `${summary} ${propertyTitle}.`, href, createdAt: new Date() }
}
