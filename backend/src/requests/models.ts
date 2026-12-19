import { Schema, model } from 'mongoose'
import { eventSchema } from '../communication/events.js'

export const bookingStatuses = ['pending', 'accepted', 'rejected', 'cancelled'] as const

const participants = {
  notificationEvents: { type: [eventSchema], default: undefined, select: false },
  propertyId: { type: Schema.Types.ObjectId, required: true },
  ownerId: { type: Schema.Types.ObjectId, required: true },
  tenantId: { type: Schema.Types.ObjectId, required: true },
  propertyTitle: { type: String, required: true },
}
const bookingSchema = new Schema({
  ...participants,
  moveIn: { type: String, required: true },
  moveOut: { type: String, required: true },
  durationMonths: { type: Number, required: true },
  message: String,
  status: { type: String, enum: bookingStatuses, default: 'pending', required: true },
  rejectionReason: String,
  decidedAt: Date,
  active: Boolean,
  reservedDays: { type: [Number], default: undefined },
}, { timestamps: true, collection: 'bookings' })

bookingSchema.index({ tenantId: 1, propertyId: 1 }, { unique: true, partialFilterExpression: { active: true }, name: 'unique_active_booking' })
bookingSchema.index({ propertyId: 1, reservedDays: 1 }, { unique: true, partialFilterExpression: { status: 'accepted' }, name: 'unique_accepted_day' })
bookingSchema.index({ tenantId: 1, createdAt: -1, _id: -1 })
bookingSchema.index({ ownerId: 1, createdAt: -1, _id: -1 })
bookingSchema.index({ 'notificationEvents._id': 1 }, { sparse: true })

const inquirySchema = new Schema({
  ...participants,
  message: { type: String, required: true },
  response: String,
  respondedAt: Date,
}, { timestamps: true, collection: 'inquiries' })
inquirySchema.index({ tenantId: 1, createdAt: -1, _id: -1 })
inquirySchema.index({ ownerId: 1, createdAt: -1, _id: -1 })
inquirySchema.index({ 'notificationEvents._id': 1 }, { sparse: true })

export const Booking = model('Booking', bookingSchema)
export const Inquiry = model('Inquiry', inquirySchema)
