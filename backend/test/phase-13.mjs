import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { request } from 'node:https'
import { dirname, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import mongoose from 'mongoose'
import sharp from 'sharp'
import { createApp } from '../dist/app.js'
import { authSecret } from '../dist/auth/router.js'
import { databaseTarget } from '../dist/database.js'
import { applicationOrigins } from '../dist/security.js'

const origin = 'https://localhost:8443'
const caddy = process.env.CADDY_BIN || 'caddy'
const name = 'bodima_phase13_' + randomUUID().replaceAll('-', '')
const jwt = randomBytes(32).toString('hex')
const password = randomUUID()
const profile = { NODE_ENV: 'production', DEPLOYMENT_ENV: 'staging' }
const atlas = 'mongodb+srv://fixture:' + password + '@example.mongodb.net/'
const target = (uri, stage = 'staging') => databaseTarget({
  ...profile, DEPLOYMENT_ENV: stage, MONGODB_URI: uri, PRODUCTION_ATLAS_HOST: 'example.mongodb.net',
})
for (const stage of ['staging', 'production']) {
  const db = 'bodima_' + stage
  assert.equal(target(atlas + db + '?retryWrites=true&w=majority', stage).dbName, db)
}
for (const uri of [atlas + 'bodima_production', atlas + 'bodima', atlas + 'bodima_staging?tls=false',
  atlas + 'bodima_staging?tlsAllowInvalidCertificates=true', 'mongodb://127.0.0.1:27017/bodima']) {
  assert.throws(() => target(uri), /Invalid Atlas/)
}
assert.throws(() => applicationOrigins(true, 'https://*.example.com'))
Object.assign(process.env, profile, { TRUST_PROXY: 'loopback', APP_ORIGINS: origin, JWT_SECRET: '0'.repeat(64) })
assert.throws(authSecret)
process.env.JWT_SECRET = jwt
assert.equal(authSecret(), jwt)
console.log('PASS deployment database, TLS, origin and secret validation')

const root = resolve('dist')
const tmp = await mkdtemp(resolve(root, 'phase13-'))
assert.equal(dirname(tmp), root)
const uploads = resolve(tmp, 'uploads')
const webRoot = resolve('../frontend/dist')
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) =>
  /^(PATH|PATHEXT|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR)$/i.test(k)))
Object.assign(env, {
  HOME: tmp, APPDATA: tmp, LOCALAPPDATA: tmp, XDG_CONFIG_HOME: tmp, XDG_DATA_HOME: tmp,
  STAGING_WEB_ROOT: webRoot.replaceAll('\\', '/'),
})
let proxy
let server
let ca
async function start(port) {
  const api = createApp().listen(port, '127.0.0.1')
  await once(api, 'listening')
  return api
}

async function call(path, status, body, extra = {}) {
  const headers = { origin, ...extra }
  let bytes
  if (body) {
    const req = new Request(origin, { method: 'POST', body: body instanceof FormData ? body : JSON.stringify(body) })
    bytes = Buffer.from(await req.arrayBuffer())
    headers['content-type'] = body instanceof FormData ? req.headers.get('content-type') : 'application/json'
    headers['content-length'] = bytes.length
    headers['x-bodima-csrf'] = '1'
  }
  return new Promise((done, fail) => {
    const req = request({ hostname: '127.0.0.1', servername: 'localhost', port: 8443,
      method: body ? 'POST' : 'GET', path, ca, agent: false, signal: AbortSignal.timeout(10000),
      headers: { ...headers, host: 'localhost:8443' } }, res => {
      const chunks = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => {
        if (res.statusCode !== status) return fail(new Error(path + ' expected ' + status + ', got ' + res.statusCode))
        done({ headers: res.headers, bytes: Buffer.concat(chunks) })
      })
      res.on('error', fail)
    })
    req.on('error', fail)
    req.end(bytes)
  })
}

try {
  await mkdir(uploads)
  process.env.PROPERTY_UPLOAD_DIR = uploads
  // Invoke the real entry point with no cloud address or inherited backend secrets.
  for (const [invalid, message] of [
    [{ JWT_SECRET: '' }, /JWT_SECRET/],
    [{ HOST: '0.0.0.0' }, /HOST/],
    [{ TRUST_PROXY: 'true' }, /TRUST_PROXY/],
    [{ APP_ORIGINS: '*' }, /APP_ORIGINS/],
    [{ PROPERTY_UPLOAD_DIR: 'relative' }, /upload storage/],
    [{ MONGODB_URI: 'invalid' }, /"stage":"CONFIGURATION","code":"DB_URI_INVALID"/],
  ]) {
    const result = spawnSync(process.execPath, ['dist/index.js'], {
      env: { ...env, ...profile, JWT_SECRET: jwt, HOST: '127.0.0.1', TRUST_PROXY: 'loopback',
        APP_ORIGINS: origin, PROPERTY_UPLOAD_DIR: uploads, ...invalid },
      windowsHide: true, timeout: 10000,
    })
    assert.equal(result.status, 1)
    assert.match(result.stderr.toString(), message)
    assert.ok(!result.stderr.includes(jwt))
  }
  console.log('PASS invalid production startup settings rejected without secret disclosure')
  const config = 'deploy/Caddyfile.staging'
  for (const file of [config, 'deploy/Caddyfile.production']) {
    const result = spawnSync(caddy, ['adapt', '--config', file, '--adapter', 'caddyfile'], { env, windowsHide: true })
    if (result.error) throw result.error
    assert.equal(result.status, 0, result.stderr.toString())
    const parsed = JSON.parse(result.stdout)
    if (file === config) {
      const listeners = Object.values(parsed.apps.http.servers).flatMap(s => s.listen)
      assert.deepEqual(listeners, ['127.0.0.1:8443'])
      assert.ok(parsed.admin.disabled)
    }
  }
  // Never use the configured cloud URI or an existing application database.
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName: name, serverSelectionTimeoutMS: 5000 })
  // An early proxy failure must not race an outstanding index build during teardown.
  const initialized = await Promise.allSettled(Object.values(mongoose.models).map(model => model.init()))
  for (const result of initialized) if (result.status === 'rejected') throw result.reason
  server = await start(0)
  const port = server.address().port
  env.STAGING_API_PORT = String(port)
  assert.equal((await fetch('http://127.0.0.1:' + port + '/api/health')).status, 403)
  proxy = spawn(caddy, ['run', '--config', config, '--adapter', 'caddyfile'], {
    env, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit'],
  })
  await once(proxy, 'spawn')
  for (let i = 0; i < 100; i++) {
    assert.equal(proxy.exitCode, null)
    ca = await readFile(resolve(tmp, process.platform === 'win32' ? 'Caddy' : 'caddy', 'pki/authorities/local/root.crt')).catch(() => undefined)
    if (ca) {
      // Caddy writes its root before the localhost leaf is ready.
      try {
        await call('/api/health', 200)
        break
      } catch (error) {
        if (!['EPROTO', 'ECONNREFUSED'].includes(error.code) || i === 99) throw error
      }
    }
    await delay(100)
  }
  assert.ok(ca)
  const home = await call('/properties/fixture', 200)
  assert.ok(home.bytes.equals(await readFile(resolve(webRoot, 'index.html'))))
  assert.match(home.headers['content-security-policy'], /connect-src 'self'/)
  const script = home.bytes.toString().match(/src="(\/assets\/[^"]+\.js)"/)[1]
  assert.ok(!(await call(script, 200)).bytes.includes('localhost:5000'))
  await call('/assets/missing.js', 404)
  await call('/api/unknown', 404)
  await call('/api/health', 200)
  await call('/api/ready', 200)
  const monitor = async expected => {
    const child = spawn(process.execPath, ['deploy/check-ready.mjs'], {
      windowsHide: true,
      env: { ...env, CHECK_ORIGIN: origin, CHECK_CA_FILE: resolve(tmp, 'caddy/pki/authorities/local/root.crt') },
    })
    const [code] = await once(child, 'exit')
    assert.equal(code, expected)
  }
  await monitor(0)
  process.env.PROPERTY_UPLOAD_DIR = resolve(tmp, 'missing')
  await call('/api/ready', 503)
  await monitor(1)
  process.env.PROPERTY_UPLOAD_DIR = uploads
  await call('/api/health', 403, undefined, { origin: 'https://other.example.test' })
  const credentials = { email: 'isolated@example.test', password }
  const registration = await call('/api/auth/register', 201, {
    ...credentials, confirmPassword: password, fullName: 'Isolated Owner', phone: '0712345678', role: 'property_owner',
  })
  assert.equal(registration.headers['access-control-allow-origin'], origin)
  const login = await call('/api/auth/login', 200, credentials)
  const session = login.headers['set-cookie'][0]
  for (const flag of ['Secure', 'HttpOnly', 'SameSite=Strict', 'Path=/api/auth']) assert.ok(session.includes(flag))
  const auth = { cookie: session.split(';')[0] }
  await call('/api/auth/me', 200, undefined, auth)
  const form = new FormData()
  form.set('details', JSON.stringify({
    title: 'Isolated room', description: 'Local test', location: 'Malabe', address: 'Test Road',
    monthlyRent: 24000, securityDeposit: 0, roomType: 'Private room', genderPreference: 'Any gender',
    amenities: ['Wi-Fi'], nearbyUniversities: [], isAvailable: true, contact: { name: 'Owner', phone: '0712345678' },
  }))
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#119966' } }).png().toBuffer()
  form.set('images', new Blob([png], { type: 'image/png' }), 'room.png')
  const listing = JSON.parse((await call('/api/auth/owner/properties', 201, form, auth)).bytes)
  const photo = listing.images[0].src
  const before = await call(photo, 200, undefined, auth)
  assert.equal(before.headers['content-type'], 'image/webp')
  await call(photo, 401)
  await call('/api/properties/' + listing.id, 404)
  await new Promise(done => server.close(done))
  server = await start(port)
  assert.ok(before.bytes.equals((await call(photo, 200, undefined, auth)).bytes))
  await call('/api/auth/logout', 204, {}, auth)
  await call('/api/auth/me', 401, undefined, auth)
  for (let i = 1; i <= 11; i++) {
    await call('/api/auth/login', i === 11 ? 429 : 401, { ...credentials, password: randomUUID() },
      { 'x-forwarded-for': '192.0.2.' + i })
  }
  console.log('PASS private HTTPS, SPA fallback, CSP, CORS, secure session, storage readiness, private upload across listener restart, proxy throttling')
} finally {
  if (proxy?.pid && proxy.exitCode === null) {
    const exited = once(proxy, 'exit')
    proxy.kill()
    await exited
  }
  if (server?.listening) await new Promise(done => server.close(done))
  if (mongoose.connection.readyState === 1) {
    assert.equal(mongoose.connection.name, name)
    assert.match(name, /^bodima_phase13_[a-f0-9]{32}$/)
    await mongoose.connection.dropDatabase()
    assert.equal((await mongoose.connection.db.listCollections().toArray()).length, 0)
  }
  await mongoose.disconnect()
  await rm(tmp, { recursive: true, maxRetries: 5, retryDelay: 200 })
}
