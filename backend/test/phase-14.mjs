import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { spawnSync } from 'node:child_process'
import { v2 as sdk } from 'cloudinary'
import { databaseTarget } from '../dist/database.js'
import { createApp } from '../dist/app.js'
import { checkUploadStorage } from '../dist/owner/images.js'
import { cloudStorage } from '../dist/owner/cloudinary.js'

const secret = () => randomBytes(32).toString('hex')
const host = 'fixture.mongodb.net'
const env = {
  NODE_ENV: 'production', DEPLOYMENT_ENV: 'production', HOST: '127.0.0.1', TRUST_PROXY: 'loopback',
  APP_ORIGINS: 'https://housing.example.org', JWT_SECRET: secret(), PRODUCTION_ATLAS_HOST: host,
  MONGODB_URI: 'mongodb+srv://fixture:' + secret() + '@' + host + '/bodima_production',
  CLOUDINARY_CLOUD_NAME: 'fixture', CLOUDINARY_API_KEY: '12345', CLOUDINARY_API_SECRET: secret(),
}
assert.equal(databaseTarget(env).dbName, 'bodima_production')
for (const change of [
  { PRODUCTION_ATLAS_HOST: undefined }, { PRODUCTION_ATLAS_HOST: 'other.mongodb.net' },
  { MONGODB_URI: env.MONGODB_URI.replace('_production', '_staging') },
  { MONGODB_URI: 'mongodb://127.0.0.1:27017/bodima' },
  { PRODUCTION_ATLAS_HOST: 'bodima-staging.mongodb.net', MONGODB_URI: env.MONGODB_URI.replace('fixture.', 'bodima-staging.') },
]) assert.throws(() => databaseTarget({ ...env, ...change }))

Object.assign(process.env, env)
for (const [key, value] of [
  ['RENDER', 'true'], ['RENDER_SERVICE_ID', 'fixture'], ['STAGING_ACCESS_PASSWORD', secret()],
  ['HOST', '0.0.0.0'], ['TRUST_PROXY', 'true'], ['PROPERTY_UPLOAD_DIR', '/tmp'],
  ['APP_ORIGINS', 'https://fixture.onrender.com'], ['APP_ORIGINS', 'https://127.0.0.1'],
  ['APP_ORIGINS', 'https://staging.example.org'], ['APP_ORIGINS', 'https://app.example.com'],
  ['APP_ORIGINS', 'https://one.example.org,https://two.example.org'], ['JWT_SECRET', env.CLOUDINARY_API_SECRET],
]) {
  process.env[key] = value
  assert.throws(createApp)
  if (key in env) process.env[key] = env[key]
  else delete process.env[key]
}
delete process.env.CLOUDINARY_API_KEY
await assert.rejects(checkUploadStorage)
process.env.CLOUDINARY_API_KEY = env.CLOUDINARY_API_KEY
await checkUploadStorage()
const filename = randomUUID() + '.webp'
let requested
sdk.url = (id, options) => {
  requested = { id, options }
  return 'https://example.invalid/test'
}
await assert.rejects(cloudStorage.read(filename))
assert.equal(requested.id, 'bodima/production/properties/' + filename.slice(0, -5))
assert.equal(requested.options.type, 'authenticated')
assert.equal(requested.options.sign_url, true)
const server = createApp().listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  const url = 'http://127.0.0.1:' + server.address().port + '/api/health'
  const denied = await fetch(url, { headers: { 'X-Forwarded-Proto': 'https' } })
  assert.equal(denied.status, 403)
  assert.equal((await denied.json()).error, 'Host is not allowed.')
  assert.equal(denied.headers.get('strict-transport-security'), 'max-age=31536000')
  assert.match(denied.headers.get('content-security-policy'), /default-src 'none'/)
} finally { server.close() }
const seed = spawnSync(process.execPath, ['dist/seed.js'], {
  env: { ...process.env, MONGODB_URI: 'mongodb://127.0.0.1:1/bodima' }, timeout: 4000, windowsHide: true,
})
assert.equal(seed.status, 1)
assert.ok(!seed.stderr.includes(env.JWT_SECRET))
console.log('PASS production database pin, origin, staging separation, signed asset namespace, host denial and seed refusal')
