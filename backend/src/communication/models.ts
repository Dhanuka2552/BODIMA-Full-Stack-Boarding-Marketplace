import { Schema, model } from 'mongoose'
import { eventFields, eventSchema } from './events.js'

const notificationSchema = new Schema({
  ...eventFields,
  readAt: Date,
}, { collection: 'notifications' })
notificationSchema.index({ recipientId: 1, createdAt: -1, _id: -1 })
notificationSchema.index({ recipientId: 1, readAt: 1 })

const messageSchema = new Schema({
  inquiryId: { type: Schema.Types.ObjectId, required: true },
  senderId: { type: Schema.Types.ObjectId, required: true },
  recipientId: { type: Schema.Types.ObjectId, required: true },
  text: { type: String, required: true, maxlength: 2000 },
  readAt: Date,
  notificationEvents: { type: [eventSchema], default: undefined, select: false },
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'messages' })
messageSchema.index({ inquiryId: 1, createdAt: -1, _id: -1 })
messageSchema.index({ recipientId: 1, readAt: 1, inquiryId: 1 })
messageSchema.index({ 'notificationEvents._id': 1 }, { sparse: true })

export const Notification = model('Notification', notificationSchema)
export const Message = model('Message', messageSchema)
