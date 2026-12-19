import { randomUUID } from 'node:crypto'
import { access, constants, mkdir, open, stat, unlink } from 'node:fs/promises'
import path from 'node:path'
import type { RequestHandler, Response } from 'express'
import multer from 'multer'
import sharp from 'sharp'
import { HttpError } from '../http-error.js'
import { renderMode } from '../render.js'
import { cloudOptions, cloudStorage } from './cloudinary.js'
import { Property } from '../property.js'

export const maxImages = 6
const maxImageBytes = 4 * 1024 * 1024
const maxImagePixels = 16_000_000
const mimeFormats = new Map([['image/jpeg', 'jpeg'], ['image/png', 'png'], ['image/webp', 'webp']])
const generatedName = /^[0-9a-f-]{36}\.webp$/
let activeUploads = 0

function useCloudStorage() {
  return renderMode() || process.env.DEPLOYMENT_ENV === 'production'
}

function uploadDirectory() {
  return path.resolve(process.env.PROPERTY_UPLOAD_DIR || 'uploads/properties')
}

export async function checkUploadStorage() {
  if (useCloudStorage()) {
    cloudOptions()
    return
  }
  const dir = process.env.PROPERTY_UPLOAD_DIR
  if (!dir || !path.isAbsolute(dir) || !(await stat(dir)).isDirectory()) {
    throw new Error('An existing absolute upload directory is required.')
  }
  await access(dir, constants.R_OK | constants.W_OK | constants.X_OK)
}

const multipartImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxImageBytes, files: maxImages, fields: 2, fieldSize: 48 * 1024, parts: maxImages + 3 },
  fileFilter: (_request, file, callback) => {
    if (!mimeFormats.has(file.mimetype)) return callback(new HttpError(415, 'Upload JPEG, PNG, or WebP images.'))
    callback(null, true)
  },
}).array('images', maxImages)

export const imageUpload: RequestHandler = (request, response, next) => {
  if (activeUploads >= (useCloudStorage() ? 1 : 4)) return next(new HttpError(503, 'Uploads are busy. Please try again shortly.'))
  activeUploads += 1
  let released = false
  function release() {
    if (released) return
    released = true
    activeUploads -= 1
  }
  response.once('finish', release)
  response.once('close', release)
  multipartImages(request, response, (error?: unknown) => {
    if (error instanceof multer.MulterError || error instanceof HttpError) return next(error)
    next(error ? new HttpError(400, 'Malformed image upload.') : undefined)
  })
}

async function normalize(file: Express.Multer.File) {
  try {
    const image = sharp(file.buffer, { limitInputPixels: maxImagePixels, failOn: 'warning' })
    const metadata = await image.metadata()
    if (metadata.format !== mimeFormats.get(file.mimetype) || (metadata.pages ?? 1) !== 1) {
      throw new Error('Unexpected image format')
    }
    return await image.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
  } catch {
    throw new HttpError(415, 'An image could not be read. Use a still JPEG, PNG, or WebP image up to 16 megapixels.')
  }
}

const localStorage = {
  async write(name: string, image: Buffer) {
    const output = await open(path.join(uploadDirectory(), name), 'wx', 0o600)
    try {
      try {
        await output.writeFile(image)
      } finally {
        await output.close()
      }
    } catch (error) {
      await removeImages([name])
      throw error
    }
  },
  remove: (name: string) => unlink(path.join(uploadDirectory(), name)),
  send: sendLocalImage,
}

function storage() {
  if (!useCloudStorage()) return localStorage
  return {
    write: cloudStorage.write,
    async remove(name: string) {
      // A failed save can mean a lost acknowledgement. Keep referenced assets.
      if (!await Property.exists({ 'images.filename': name })) await cloudStorage.remove(name)
    },
    async send(response: Response, name: string) {
      response.send(await cloudStorage.read(name))
    },
  }
}

export async function removeImages(names: readonly string[]) {
  const store = storage()
  await Promise.all(names.filter(name => generatedName.test(name)).map(async name => {
    try {
      await store.remove(name)
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        console.error('Property image cleanup requires reconciliation.', name)
      }
    }
  }))
}

export async function saveImages(files: Express.Multer.File[]) {
  if (!files.length) return []
  if (process.env.NODE_ENV === 'production') await checkUploadStorage()
  else await mkdir(uploadDirectory(), { recursive: true, mode: 0o700 })

  const names: string[] = []
  const store = storage()
  try {
    for (const file of files) {
      const image = await normalize(file)
      const name = `${randomUUID()}.webp`
      await store.write(name, image)
      names.push(name)
    }
    return names
  } catch (error) {
    await removeImages(names)
    throw error
  }
}

export function sendImage(response: Response, filename: string) {
  if (!generatedName.test(filename)) throw new HttpError(404, 'Image not found.')
  response.type('webp')
  response.set('X-Content-Type-Options', 'nosniff')
  response.set('Cache-Control', 'private, no-store')
  return storage().send(response, filename)
}

function sendLocalImage(response: Response, filename: string) {
  return new Promise<void>((resolve, reject) => {
    response.sendFile(filename, { root: uploadDirectory(), cacheControl: false }, error => {
      if (!error) return resolve()
      // Express reports a cancelled download through the sendFile callback.
      // Only suppress it when the connection is already gone.
      if ('code' in error && error.code === 'ECONNABORTED'
        && (response.destroyed || response.socket?.destroyed)) return resolve()
      if (error instanceof Error && 'status' in error && error.status === 404) {
        return reject(new HttpError(404, 'Image not found.'))
      }
      reject(error)
    })
  })
}
