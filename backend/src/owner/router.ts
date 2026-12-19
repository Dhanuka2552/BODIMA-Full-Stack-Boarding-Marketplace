import express, { type Request } from 'express'
import { deliverPropertyEvents } from '../communication/delivery.js'
import { protectedLimit } from '../limits.js'
import mongoose from 'mongoose'
import { isDeepStrictEqual } from 'node:util'
import { HttpError } from '../http-error.js'
import { Property } from '../property.js'
import { imageUpload, maxImages, removeImages, saveImages, sendImage } from './images.js'
import { parseProperty, retainedNames } from './validation.js'

export const ownerProperties = express.Router()
const mutationLimit = protectedLimit('owner', {
  windowMs: 15 * 60 * 1000,
  limit: 40,
  keyGenerator: (_request, response) => ownerId(response),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many property changes. Please try again later.' },
})

function ownerId(response: express.Response): string {
  return response.locals.user.id
}

function propertyId(value: unknown) {
  if (typeof value !== 'string' || !mongoose.isObjectIdOrHexString(value)) throw new HttpError(400, 'Invalid property ID.')
  return value
}

async function ownedProperty(value: unknown, owner: string) {
  const property = await Property.findOne({ _id: propertyId(value), ownerId: owner, isDemo: false })
  if (!property) throw new HttpError(404, 'Property not found.')
  return property
}

function ownerView(property: InstanceType<typeof Property>) {
  const { _id, title, description, address, location, monthlyRent, securityDeposit, roomType,
    genderPreference, amenities, nearbyUniversities, contact, isAvailable, status, rejectionReason, images } = property
  return {
    id: String(_id), title, description, address, location, monthlyRent, securityDeposit,
    roomType, genderPreference, amenities, nearbyUniversities, contact, isAvailable, status, rejectionReason,
    images: images.map(image => ({
      name: image.filename,
      alt: image.alt,
      src: `/api/auth/owner/properties/${_id}/images/${image.filename}`,
    })),
  }
}

function files(request: Request) {
  return Array.isArray(request.files) ? request.files : []
}

function imageCount(count: number) {
  if (count < 1 || count > maxImages) throw new HttpError(400, `Keep between 1 and ${maxImages} property images.`)
}

function checkMultipart(request: Request, _response: express.Response, next: express.NextFunction) {
  if (!request.is('multipart/form-data')) throw new HttpError(415, 'Send property details as multipart form data.')
  next()
}

function imageEntry(id: string, name: string, title: string) {
  return { filename: name, src: `/api/properties/${id}/images/${name}`, alt: `Photo of ${title}` }
}

ownerProperties.get('/', async (_request, response) => {
  const properties = await Property.find({ ownerId: ownerId(response), isDemo: false }).sort({ updatedAt: -1, _id: -1 })
  const available = properties.filter(property => property.isAvailable).length
  response.json({
    properties: properties.map(ownerView),
    stats: {
      total: properties.length,
      available,
      occupied: properties.length - available,
      pending: properties.filter(property => property.status === 'pending').length,
    },
  })
})

ownerProperties.get('/:id', async (request, response) => {
  response.json(ownerView(await ownedProperty(request.params.id, ownerId(response))))
})

ownerProperties.get('/:id/images/:filename', async (request, response) => {
  const property = await ownedProperty(request.params.id, ownerId(response))
  if (!property.images.some(image => image.filename === request.params.filename)) throw new HttpError(404, 'Image not found.')
  await sendImage(response, request.params.filename)
})

ownerProperties.post('/', mutationLimit, checkMultipart, imageUpload, async (request, response) => {
  const input = parseProperty(request.body?.details)
  const uploads = files(request)
  imageCount(uploads.length)
  const property = new Property({ ...input, ownerId: ownerId(response), isDemo: false, status: 'pending' })
  const names = await saveImages(uploads)
  try {
    property.set('images', names.map(name => imageEntry(property.id, name, input.title)))
    await property.save()
  } catch (error) {
    await removeImages(names)
    throw error
  }
  response.status(201).json(ownerView(property))
})

ownerProperties.patch('/:id', mutationLimit, async (request, response, next) => {
  response.locals.property = await ownedProperty(request.params.id, ownerId(response))
  next()
}, checkMultipart, imageUpload, async (request, response) => {
  const property: InstanceType<typeof Property> = response.locals.property
  const input = parseProperty(request.body?.details)
  const uploads = files(request)
  const previous = property.images.flatMap(image => image.filename ? [image.filename] : [])
  const retained = retainedNames(request.body?.retain, previous)
  imageCount(retained.length + uploads.length)
  const stored: Record<string, unknown> = property.toObject()
  const materialChange = uploads.length > 0 || !isDeepStrictEqual(previous, retained) ||
    Object.entries(input).some(([field, value]) => field !== 'isAvailable' && !isDeepStrictEqual(stored[field], value))
  const added = await saveImages(uploads)
  try {
    property.set(input)
    if (materialChange) {
      property.set({
        status: 'pending', rejectionReason: undefined, reviewedAt: undefined, reviewedBy: undefined,
        images: [...retained, ...added].map(name => imageEntry(property.id, name, input.title)),
      })
    }
    await property.save()
  } catch (error) {
    await removeImages(added)
    throw error
  }
  await removeImages(previous.filter(name => !retained.includes(name)))
  response.json(ownerView(property))
})

ownerProperties.delete('/:id', mutationLimit, async (request, response) => {
  const property = await ownedProperty(request.params.id, ownerId(response))
  try {
    await deliverPropertyEvents(property._id)
  } catch {
    throw new HttpError(503, 'Review notifications are still being saved. Try deleting again shortly.')
  }
  const result = await Property.deleteOne({
    _id: property._id, ownerId: ownerId(response), isDemo: false, __v: property.get('__v'), 'notificationEvents._id': { $exists: false },
  })
  if (!result.deletedCount) throw new HttpError(409, 'The property changed. Refresh the dashboard and try again.')
  await removeImages(property.images.flatMap(image => image.filename ? [image.filename] : []))
  response.status(204).end()
})
