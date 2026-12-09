import { Schema, model } from 'mongoose'

export const roomTypes = ['Private room', 'Shared room', 'Studio'] as const
export const genderPreferences = ['Women only', 'Men only', 'Any gender'] as const

const imageSchema = new Schema({
  src: { type: String, required: true, trim: true },
  alt: { type: String, required: true, trim: true },
}, { _id: false })

const propertySchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 4000 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  monthlyRent: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  securityDeposit: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  roomType: { type: String, required: true, enum: roomTypes },
  genderPreference: { type: String, required: true, enum: genderPreferences },
  amenities: [{ type: String, trim: true }],
  images: { type: [imageSchema], validate: (images: unknown[]) => images.length > 0 },
  nearbyUniversities: [{ type: String, trim: true }],
  isAvailable: { type: Boolean, required: true },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft', required: true },
  isDemo: { type: Boolean, required: true, default: false },
  demoSeedKey: { type: String, unique: true, sparse: true, select: false },
}, { timestamps: true, collection: 'properties' })

export const Property = model('Property', propertySchema)
