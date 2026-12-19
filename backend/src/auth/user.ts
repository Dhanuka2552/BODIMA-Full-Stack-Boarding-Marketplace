import { Schema, model } from 'mongoose'

export const publicRoles = ['tenant', 'property_owner'] as const
export const roles = [...publicRoles, 'admin'] as const
export type Role = typeof roles[number]

const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  phone: { type: String, required: true, maxlength: 16 },
  passwordHash: { type: String, required: true, select: false },
  credentialVersion: { type: Number, default: 0, select: false },
  resetDigest: { type: String, select: false },
  resetExpires: { type: Date, select: false },
  role: { type: String, enum: roles, required: true },
  favoriteProperties: { type: [Schema.Types.ObjectId], default: undefined },
  recentlyViewedProperties: { type: [Schema.Types.ObjectId], default: undefined },
}, { timestamps: true, collection: 'users' })

const sessionSchema = new Schema({
  _id: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true, ref: 'User' },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: 'auth_sessions' })

export const User = model('User', userSchema)
export const AuthSession = model('AuthSession', sessionSchema)
