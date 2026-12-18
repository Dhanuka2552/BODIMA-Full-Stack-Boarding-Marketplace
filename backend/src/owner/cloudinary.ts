import { v2 as sdk } from 'cloudinary'
import { HttpError } from '../http-error.js'

export function cloudOptions() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env
  if (!cloud_name || !/^[a-z0-9_-]+$/i.test(cloud_name) || !api_key || !/^\d+$/.test(api_key)
    || !api_secret || api_secret.trim().length < 16 || process.env.CLOUDINARY_URL) {
    throw new Error('Invalid Cloudinary configuration.')
  }
  return { cloud_name, api_key, api_secret, secure: true, resource_type: 'image' as const, type: 'authenticated' as const }
}

function publicId(name: string) {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/.test(name)) {
    throw new HttpError(404, 'Image not found.')
  }
  const stage = process.env.DEPLOYMENT_ENV
  if (stage !== 'production' && stage !== 'staging') throw new Error('Missing image environment.')
  return 'bodima/' + stage + '/properties/' + name.slice(0, -5)
}

export const cloudStorage = {
  async write(name: string, image: Buffer) {
    const id = publicId(name)
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(new HttpError(502, 'Image storage unavailable.'))
      const stream = sdk.uploader.upload_stream({
        ...cloudOptions(), public_id: id, overwrite: false, timeout: 30000,
      }, (error, result) => {
        if (error || result?.public_id !== id || result.type !== 'authenticated'
          || result.format !== 'webp' || result.existing) return fail()
        resolve()
      })
      stream.once('error', fail)
      stream.end(image)
    }).catch(() => {
      // A timeout does not prove whether the provider stored this ID.
      console.error('Check uncertain staging upload before reconciliation.', name)
      throw new HttpError(502, 'Image storage unavailable.')
    })
  },
  async remove(name: string) {
    const { result } = await sdk.uploader.destroy(publicId(name), { ...cloudOptions(), invalidate: true })
    if (result !== 'ok' && result !== 'not found') throw new Error('Image cleanup failed.')
  },
  async read(name: string) {
    const url = new URL(sdk.url(publicId(name), { ...cloudOptions(), format: 'webp', sign_url: true }))
    if (url.origin !== 'https://res.cloudinary.com' || !url.pathname.includes('/image/authenticated/s--')) {
      throw new Error('Invalid image delivery configuration.')
    }
    try {
      const result = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
      if (result.status === 404) throw new HttpError(404, 'Image not found.')
      if (!result.ok || result.headers.get('content-type') !== 'image/webp') throw new Error()
      return Buffer.from(await result.arrayBuffer())
    } catch (error) {
      if (error instanceof HttpError) throw error
      throw new HttpError(502, 'Image storage unavailable.')
    }
  },
}
