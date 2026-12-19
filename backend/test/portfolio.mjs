import assert from 'node:assert/strict'
import { once } from 'node:events'
import { request } from 'node:http'
import { createApp } from '../dist/app.js'
import { demoProperties } from '../dist/seed-data.js'

export async function verifyPortfolio(host, auth, db) {
  process.env.PUBLIC_PORTFOLIO_DEMO = 'true'
  const server = createApp().listen(0, '127.0.0.1')
  delete process.env.PUBLIC_PORTFOLIO_DEMO
  await once(server, 'listening')
  async function check(path, expected, method = 'GET', extra = {}) {
    const req = request({ host: '127.0.0.1', port: server.address().port, path, method,
      headers: { host, 'X-Forwarded-For': '192.0.2.80', 'X-Forwarded-Proto': 'https', ...extra } })
    const response = once(req, 'response')
    req.end()
    const [res] = await response
    const bytes = []
    for await (const chunk of res) bytes.push(chunk)
    assert.equal(res.statusCode, expected, method + ' ' + path)
    assert.equal(res.headers['strict-transport-security'], 'max-age=31536000')
    assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow')
    assert.equal(res.headers['set-cookie'], undefined)
    assert.equal(res.headers['access-control-allow-origin'], undefined)
    if (expected === 401) assert.match(res.headers['www-authenticate'], /^Basic /)
    if (expected === 200 && path.startsWith('/demo')) {
      assert.match(res.headers['content-security-policy'], /connect-src 'none'/)
      assert.match(res.headers['content-security-policy'], /form-action 'none'/)
      assert.equal(res.headers['www-authenticate'], undefined)
    }
    if (expected === 429) assert.ok(res.headers['retry-after'])
    return Buffer.concat(bytes).toString()
  }
  try {
    const counters = db.collection('rate_counters')
    const before = await counters.find().toArray()
    const page = await check('/demo', 200)
    assert.match(page, /Interactive portfolio demo/)
    await check('/demo/', 200, 'HEAD')
    await check('/demo', 403, 'GET', { host: 'wrong.invalid' })
    await check('/demo', 403, 'GET', { 'X-Forwarded-Proto': 'http' })
    const bundle = await check(page.match(/src="([^"]+\.js)"/)[1], 200)
    assert.doesNotMatch(bundle, /\/api\/|cloudinary|localhost:5000|CLOUDINARY_API_SECRET|bodima_session/i)
    await check(page.match(/href="([^"]+\.css)"/)[1], 200)
    for (const route of ['login', 'register', 'tenant', 'owner', 'admin/users', 'notifications', 'messages', 'support']) {
      await check('/demo/' + route, 200)
    }
    await check('/demo/favicon.svg', 200)
    await check('/demo/images/hero.webp', 200)
    for (const photo of ['study', 'twin', 'dining', 'bath']) await check('/demo/images/room-' + photo + '.webp', 200)
    for (const room of demoProperties) {
      assert.ok(bundle.includes(room.title))
      await check('/demo' + room.images[0].src, 200)
      await check('/demo/properties/' + room.demoSeedKey.slice(8), 200)
    }
    for (const path of ['/api/properties', '/api/auth/me', '/assets/index.js', '/.env', '/index.html',
      '/%2e%2e/api/auth/me', '/images/private.webp', '/properties/unknown', '/assets/index-fake.js']) {
      await check('/demo' + path, 404)
    }
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
      await check('/demo/api/auth/register', 405, method, { authorization: auth })
      await check('/demo', 405, method)
    }
    for (let n = 1; n <= 121; n++) {
      await check('/demo', n <= 120 ? 200 : 429, 'HEAD', { 'X-Forwarded-For': '192.0.2.81' })
    }
    assert.deepEqual(await counters.find().toArray(), before)
    for (const path of ['/', '/api/ready', '/api/auth/me', '/api/properties', '/api/auth/admin/cases',
      '/api/auth/owner/properties/fixture/images/private.webp']) await check(path, 401)
    for (const route of ['register', 'login', 'owner/properties', 'tenant/requests/bookings/fixture',
      'tenant/requests/inquiries/fixture', 'messages', 'cases']) await check('/api/auth/' + route, 401, 'POST')
    await check('/api/ready', 200, 'GET', { authorization: auth })
    console.log('PASS static portfolio, demo throttle, host, CSP, no counter writes and private API boundaries')
  } finally {
    server.close()
  }
}
