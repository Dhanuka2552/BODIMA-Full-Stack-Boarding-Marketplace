import assert from 'node:assert/strict'
import { once } from 'node:events'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { createApp } from '../dist/app.js'
import { User } from '../dist/auth/user.js'
import { applicationOrigins } from '../dist/security.js'
import { sendImage } from '../dist/owner/images.js'

async function verifyImageDelivery() {
  const deliver = (destroyed, error, socketClosed = false) => sendImage({
    destroyed,
    socket: { destroyed: socketClosed },
    type() {},
    set() {},
    sendFile(_name, _options, done) { done(error) },
  }, 'a1234567-1234-1234-1234-123456789abc.webp')
  const cancelled = Object.assign(new Error('Cancelled'), { code: 'ECONNABORTED' })
  await deliver(true, cancelled)
  await deliver(false, cancelled, true)
  await assert.rejects(deliver(false, cancelled), error => error === cancelled)
  const failure = Object.assign(new Error('Read failure'), { code: 'EIO' })
  await assert.rejects(deliver(true, failure), error => error === failure)
  await assert.rejects(deliver(false, Object.assign(new Error(), { status: 404 })), { status: 404 })
  console.log('PASS Phase 12: image disconnect, live connection, missing file and I/O error handling')
}

export async function verifySecurity({ api, first, firstEmail, password }) {
  await verifyImageDelivery()
  const hash = (await User.findOne({ email: firstEmail }).select('+passwordHash')).passwordHash
  assert.equal(bcrypt.getRounds(hash), 12)
  assert.equal(await bcrypt.compare(password, hash), true)
  assert.equal(await bcrypt.compare('incorrect fixture password', hash), false)

  const token = first.cookie.slice('bodima_session='.length)
  const { iss, aud, sub, jti, exp, iat } = jwt.decode(token)
  assert.equal(exp - iat, 8 * 60 * 60)
  await api('/auth/me', { cookie: first.cookie })
  for (const expiration of [{}, { exp: iat - 1 }]) {
    const fixture = jwt.sign({ iss, aud, sub, jti, ...expiration }, process.env.JWT_SECRET, { algorithm: 'HS256' })
    await api('/auth/me', { cookie: 'bodima_session=' + fixture, status: 401 })
  }

  for (const invalid of [undefined, '*', 'http://app.example.test', 'https://app.example.test/path']) {
    assert.throws(() => applicationOrigins(true, invalid), /APP_ORIGINS/)
  }
  for (const path of ['/health', '/properties?page=1&limit=12']) {
    const timings = []
    for (let index = 0; index < 25; index++) {
      const started = performance.now()
      await api(path)
      timings.push(performance.now() - started)
    }
    timings.sort((a, b) => a - b)
    console.log('LOCAL fixture API %s (n=25): p50 %d ms, p95 %d ms', path,
      timings[12].toFixed(1), timings[23].toFixed(1))
  }
  const origin = 'https://app.example.test'
  process.env.NODE_ENV = 'production'
  process.env.APP_ORIGINS = origin
  let server
  try {
    server = createApp().listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port + '/api'
    const response = await fetch(base + '/health', { headers: { Origin: origin } })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(response.headers.get('x-frame-options'), 'DENY')
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
    assert.equal(response.headers.get('strict-transport-security'), 'max-age=31536000')
    assert.match(response.headers.get('content-security-policy'), /default-src 'none'/)
    assert.equal(response.headers.get('x-powered-by'), null)
    const denied = await fetch(base + '/health', { headers: { Origin: 'http://localhost:5173' } })
    assert.equal(denied.status, 403)
    assert.equal(denied.headers.get('access-control-allow-origin'), null)
    const login = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Bodima-CSRF': '1' },
      body: JSON.stringify({ email: firstEmail, password }),
    })
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie')
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/auth']) {
      assert.ok(cookie.includes(flag))
    }
    for (let attempt = 1; attempt <= 11; attempt++) {
      const failed = await fetch(base + '/auth/login', {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Bodima-CSRF': '1' },
        body: JSON.stringify({ email: firstEmail, password: 'incorrect fixture password' }),
      })
      assert.equal(failed.status, attempt <= 10 ? 401 : 429)
      const body = await failed.json()
      assert.deepEqual(Object.keys(body), ['error'])
    }
  } finally {
    if (server?.listening) await new Promise(done => server.close(done))
    process.env.NODE_ENV = 'development'
    delete process.env.APP_ORIGINS
  }
  console.log('PASS Phase 12: bcrypt, JWT expiration, production CORS, cookies, API headers and login rate limit')
}
