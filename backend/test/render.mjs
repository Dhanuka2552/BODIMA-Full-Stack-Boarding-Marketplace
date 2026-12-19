import assert from 'node:assert/strict'
import { Blob, Buffer } from 'node:buffer'
import console from 'node:console'
import process from 'node:process'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { request } from 'node:http'
import { Writable } from 'node:stream'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { v2 as sdk } from 'cloudinary'
import { verifyPortfolio } from './portfolio.mjs'
import { createApp } from '../dist/app.js'
import { cloudStorage } from '../dist/owner/cloudinary.js'
import { checkUploadStorage, removeImages } from '../dist/owner/images.js'
import { Property } from '../dist/property.js'

const { FormData, Response } = globalThis

const secret = () => randomBytes(32).toString('hex')
const host = 'fixture.onrender.com'
const origin = 'https://' + host
const dbName = 'bodima_render_test_' + randomUUID().replaceAll('-', '')
const env = process.env
delete env.CLOUDINARY_URL
delete env.PUBLIC_PORTFOLIO_DEMO
Object.assign(env, {
  NODE_ENV: 'production', DEPLOYMENT_ENV: 'staging', RENDER: 'true', HOST: '0.0.0.0', PORT: '10000',
  APP_ORIGINS: origin, RENDER_EXTERNAL_URL: origin, TRUST_PROXY: 'render', JWT_SECRET: secret(),
  CLOUDINARY_CLOUD_NAME: 'fixture', CLOUDINARY_API_KEY: '123456789', CLOUDINARY_API_SECRET: secret(),
})
delete env.STAGING_ACCESS_PASSWORD
assert.throws(createApp)
env.STAGING_ACCESS_PASSWORD = secret()
for (const key of ['APP_ORIGINS', 'DEPLOYMENT_ENV', 'TRUST_PROXY', 'NODE_ENV', 'RENDER_EXTERNAL_URL']) {
  const previous = env[key]
  delete env[key]
  assert.throws(createApp)
  env[key] = previous
}
const key = env.CLOUDINARY_API_KEY
delete env.CLOUDINARY_API_KEY
await assert.rejects(checkUploadStorage)
env.CLOUDINARY_API_KEY = key
await checkUploadStorage()
const auth = 'Basic ' + Buffer.from('staging:' + env.STAGING_ACCESS_PASSWORD).toString('base64')
const assets = new Map()
let failAfter = -1
let denyDelete = false
sdk.uploader.upload_stream = (options, callback) => new Writable({
  write(bytes, _, done) {
    assert.equal(options.overwrite, false)
    assert.equal(options.type, 'authenticated')
    assert.equal(options.api_secret, env.CLOUDINARY_API_SECRET)
    assert.match(options.public_id, /^bodima\/staging\/properties\/[a-f0-9-]{36}$/)
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    if (failAfter-- === 0) callback(new Error('Upload failed'))
    else {
      assets.set(options.public_id, bytes)
      callback(null, { public_id: options.public_id, type: options.type, format: 'webp' })
    }
    done()
  },
})
sdk.uploader.destroy = async (id, options) => {
  assert.equal(options.type, 'authenticated')
  if (denyDelete) throw new Error('simulated cleanup outage')
  return { result: assets.delete(id) ? 'ok' : 'not found' }
}
globalThis.fetch = async url => {
  assert.equal(url.origin, 'https://res.cloudinary.com')
  assert.match(url.pathname, /^\/fixture\/image\/authenticated\/s--/)
  const id = url.pathname.slice(url.pathname.indexOf('bodima/'), -5)
  assert.ok(assets.has(id))
  return new Response(assets.get(id), { headers: { 'Content-Type': 'image/webp' } })
}
await assert.rejects(cloudStorage.remove('../outside.webp'))
await assert.rejects(cloudStorage.read('https://example.test/file.webp'))
let server
async function call(path, expected, { headers = {}, body, method = body ? 'POST' : 'GET' } = {}) {
  const req = request({ host: '127.0.0.1', port: server.address().port, path, method, headers: {
    host, 'X-Forwarded-Proto': 'https', authorization: auth, origin, 'X-Bodima-CSRF': '1', ...headers,
  } })
  const pending = once(req, 'response')
  req.end(body)
  const [res] = await pending
  const chunks = []
  for await (const chunk of res) chunks.push(chunk)
  assert.equal(res.statusCode, expected, method + ' ' + path)
  assert.equal(res.headers['strict-transport-security'], 'max-age=31536000')
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
  assert.equal(res.headers['x-frame-options'], 'DENY')
  assert.equal(res.headers['referrer-policy'], 'no-referrer')
  const frontend = !path.startsWith('/api/') && (expected === 200 || path === '/assets/missing.js' && expected === 404)
  assert.equal(res.headers['content-security-policy'], frontend
    ? "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; connect-src 'self'; img-src 'self' blob: data:"
    : "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  const bytes = Buffer.concat(chunks)
  return { headers: res.headers, bytes, json: () => JSON.parse(bytes.toString()) }
}
try {
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 5000 })
  server = createApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  await call('/demo', 401, { headers: { authorization: '' } })
  const guest = { headers: { authorization: '' } }
  assert.deepEqual((await call('/api/health', 200, guest)).json(), { status: 'ok' })
  const page = await call('/tenant/profile', 200)
  const asset = page.bytes.toString().match(/src="(\/assets\/[^"]+\.js)"/)[1]
  assert.match(page.headers['content-security-policy'], /connect-src 'self'/)
  for (const path of ['/', '/tenant/profile', asset, '/images/hero.webp', '/api/auth/me', '/api/ready', '/api/properties']) {
    await call(path, 401, guest)
  }
  await call('/', 403, { headers: { 'X-Forwarded-Proto': 'http' } })
  const rejectedHost = await call('/', 403, { headers: { host: 'other.onrender.com', authorization: '' } })
  assert.equal(rejectedHost.headers['www-authenticate'], undefined)
  assert.equal(rejectedHost.headers['x-robots-tag'], 'noindex, nofollow')
  await call('/api/properties', 403, { headers: { origin: 'https://other.example' } })
  await call('/api/missing', 404)
  await call('/assets/missing.js', 404)
  assert.doesNotMatch((await call(asset, 200)).bytes.toString(), /localhost:5000|CLOUDINARY_API_SECRET/)
  await call('/api/auth/me', 401)
  const password = secret()
  const registration = { headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    email: 'owner@example.test', role: 'property_owner', fullName: 'Fixture Owner', phone: '0712345678',
    password, confirmPassword: password,
  }) }
  await call('/api/auth/register', 403, { ...registration, headers: { ...registration.headers, 'X-Bodima-CSRF': '' } })
  const session = (await call('/api/auth/register', 201, registration)).headers['set-cookie'][0]
  assert.match(session, /HttpOnly.*Secure.*SameSite=Strict/)
  const cookie = session.split(';')[0]
  await call('/api/auth/me', 200, { headers: { cookie } })
  console.log('PASS fail-closed configuration, gate, health, SPA, assets, HTTPS proxy, CORS, CSRF and secure session')
  const png = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#abcdef' } }).png().toBuffer()
  async function upload(path, method, status, count = 1) {
    const form = new FormData()
    form.set('details', JSON.stringify({
      title: 'Fixture Boarding', description: 'Synthetic listing', address: 'Fixture Road', location: 'Malabe',
      monthlyRent: 24000, securityDeposit: 24000, roomType: 'Private room', genderPreference: 'Any gender',
      amenities: ['Wi-Fi'], nearbyUniversities: ['SLIIT'], isAvailable: true, contact: { name: 'Fixture Owner', phone: '0712345678' },
    }))
    if (method === 'PATCH') form.set('retain', '[]')
    for (let i = 0; i < count; i++) form.append('images', new Blob([png], { type: 'image/png' }), 'sample.png')
    const payload = new Response(form)
    return (await call(path, status, { method, headers: { cookie, 'content-type': payload.headers.get('content-type') },
      body: Buffer.from(await payload.arrayBuffer()) })).json()
  }
  const base = '/api/auth/owner/properties'
  const secondRegistration = await call('/api/auth/register', 201, {
    ...registration, body: JSON.stringify({ ...JSON.parse(registration.body), email: 'second-owner@example.test' }),
  })
  const otherOwner = { headers: { cookie: secondRegistration.headers['set-cookie'][0].split(';')[0] } }
  const property = await upload(base, 'POST', 201)
  const path = base + '/' + property.id
  const original = property.images[0]
  assert.equal(property.status, 'pending')
  assert.deepEqual((await call(base, 200, otherOwner)).json().properties, [])
  await call(path, 404, otherOwner)
  await call(original.src, 404, otherOwner)
  await call(path, 404, { ...otherOwner, method: 'PATCH' })
  assert.equal((await call(path, 200, { headers: { cookie } })).json().status, 'pending')
  await call(original.src, 401, guest)
  await call(original.src, 401)
  await call('/api/properties/' + property.id + '/images/' + original.name, 404)
  await call(original.src, 200, { headers: { cookie } })
  await removeImages([original.name])
  assert.equal(assets.size, 1)
  failAfter = 1
  await upload(path, 'PATCH', 502, 2)
  assert.equal(assets.size, 1)
  await call(original.src, 200, { headers: { cookie } })
  const updated = await upload(path, 'PATCH', 200)
  assert.equal(assets.size, 1)
  await call(original.src, 404, { headers: { cookie } })
  await call(updated.images[0].src, 200, { headers: { cookie } })
  denyDelete = true
  await call(path, 204, { method: 'DELETE', headers: { cookie } })
  assert.equal(assets.size, 1)
  await call(updated.images[0].src, 404, { headers: { cookie } })
  denyDelete = false
  await removeImages([updated.images[0].name])
  assert.equal(assets.size, 0)
  assert.equal(await Property.countDocuments(), 0)
  console.log('PASS second owner denied property read, private image and update, pending image hidden')
  for (let i = 0; i < 21; i++) {
    await call('/', i === 20 ? 429 : 401, {
      headers: { authorization: 'Basic invalid', 'X-Forwarded-For': '192.0.2.' + i + ', 192.0.2.100' },
    })
  }
  console.log('PASS mocked authenticated upload, signed read, image privacy, replacement, cleanup recovery and gate rate limit')
  // Let the shared staging counter admission budget refill between two synthetic clients.
  await new Promise(resolve => setTimeout(resolve, 2000))
  await verifyPortfolio(host, auth, mongoose.connection.db)
  console.log('PASS HSTS and CSP on health, challenge, early rejection, throttle, API, SPA and static assets')
} finally {
  server?.close()
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && /^bodima_render_test_[a-f0-9]{32}$/.test(dbName)) {
    await mongoose.connection.dropDatabase()
  }
  await mongoose.disconnect()
}
