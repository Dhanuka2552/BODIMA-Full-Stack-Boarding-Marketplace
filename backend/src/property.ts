import { Schema, model } from 'mongoose'
import { eventSchema } from './communication/events.js'

export const roomTypes = ['Private room', 'Shared room', 'Studio'] as const
export const genderPreferences = ['Women only', 'Men only', 'Any gender'] as const
export const publicVisibility = { status: 'published', isAvailable: true } as const

const imageSchema = new Schema({
  src: { type: String, required: true, trim: true },
  alt: { type: String, required: true, trim: true },
  filename: { type: String },
}, { _id: false })

const contactSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, required: true, maxlength: 16 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254 },
}, { _id: false })

const propertySchema = new Schema({
  notificationEvents: { type: [eventSchema], default: undefined, select: false },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 4000 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  address: { type: String, trim: true, maxlength: 250 },
  monthlyRent: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  securityDeposit: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  roomType: { type: String, required: true, enum: roomTypes },
  genderPreference: { type: String, required: true, enum: genderPreferences },
  amenities: [{ type: String, trim: true }],
  images: { type: [imageSchema], validate: (images: unknown[]) => images.length > 0 },
  nearbyUniversities: [{ type: String, trim: true }],
  contact: { type: contactSchema },
  isAvailable: { type: Boolean, required: true },
  status: { type: String, enum: ['draft', 'pending', 'published', 'rejected', 'archived'], default: 'draft', required: true },
  rejectionReason: { type: String, trim: true, maxlength: 500 },
  reviewedAt: { type: Date },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  isDemo: { type: Boolean, required: true, default: false },
  demoSeedKey: { type: String, unique: true, sparse: true, select: false },
}, { timestamps: true, collection: 'properties', optimisticConcurrency: true })

propertySchema.index({ title: 'text', location: 'text', nearbyUniversities: 'text' }, {
  name: 'public_property_text', default_language: 'none', partialFilterExpression: publicVisibility,
})
propertySchema.index({ monthlyRent: 1, _id: 1 }, { name: 'public_property_rent', partialFilterExpression: publicVisibility })
propertySchema.index({ createdAt: -1, _id: -1 }, { name: 'public_property_newest', partialFilterExpression: publicVisibility })
propertySchema.index({ amenities: 1 }, { name: 'public_property_amenities', partialFilterExpression: publicVisibility })

propertySchema.index({ 'notificationEvents._id': 1 }, { sparse: true })
export const Property = model('Property', propertySchema)
