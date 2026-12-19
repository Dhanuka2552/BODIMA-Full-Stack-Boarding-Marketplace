import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { createApp } from '../dist/app.js'
import { User } from '../dist/auth/user.js'
import { hashPassword } from '../dist/auth/password.js'
import { SupportCase } from '../dist/support.js'
import { Inquiry, Booking } from '../dist/requests/models.js'
import { Property } from '../dist/property.js'
import { demoProperties } from '../dist/seed-data.js'

const dbName = 'bodima_completion_' + randomUUID().replaceAll('-', '')
const mailbox = []
const deliver = (email, token) => mailbox.push({ email, token })
async function waitForMail(count) {
  for (let n = 0; n < 100 && mailbox.length < count; n++) await delay(20)
  assert.equal(mailbox.length, count)
}
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.NODE_ENV = 'production'
process.env.APP_ORIGINS = 'https://fixture.example.org'
assert.throws(() => createApp(deliver), /restricted/)
process.env.NODE_ENV = 'test'
const origin = 'http://127.0.0.1:5173'
process.env.APP_ORIGINS = origin
let server
async function start(send) {
  server = createApp(send).listen(0, '127.0.0.1')
  await once(server, 'listening')
}
async function call(path, status, body, cookie, method = body ? 'POST' : 'GET', csrf = '1') {
  const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/auth/' + path, {
    method, headers: { origin, 'Content-Type': 'application/json', 'X-Bodima-CSRF': csrf, ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
  })
  const text = await r.text()
  if (status) assert.equal(r.status, status, method + ' ' + path)
  assert(!mailbox.some(x => text.includes(x.token)))
  assert(!/passwordHash|resetDigest|credentialVersion/.test(text))
  return { status: r.status, data: text ? JSON.parse(text) : null, cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
const password = randomUUID()
const email = 'tenant@example.test'
const login = async (email, password) => (await call('login', 200, { email, password })).cookie
const pair = password => ({ password, confirmPassword: password })
try {
  await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 4000 })
  await Promise.all(Object.values(mongoose.models).map(m => m.init()))
  await start()
  assert.equal((await call('recovery', 200)).data.available, false)
  await call('recovery/request', 503, { email })
  await new Promise(done => server.close(done))
  await start(deliver)
  const [tenant, owner, admin, outsider] = await User.create(await Promise.all(
    ['tenant','property_owner','admin','outsider'].map(async name => ({
      role: name === 'outsider' ? 'tenant' : name, email: name + '@example.test',
      fullName: name, phone: '0000000000', passwordHash: await hashPassword(password),
    })),
  ))
  const one = await login(email, password)
  const two = await login(email, password)
  const staff = await login(admin.email, password)
  const claims = jwt.decode(staff.slice(staff.indexOf('=') + 1))
  assert.equal(claims.exp - claims.iat, 1800)
  const other = await login(outsider.email, password)
  await call('recovery/request', 403, { email }, null, 'POST', '')
  const unknown = await call('recovery/request', 202, { email: 'missing@example.test' })
  const privileged = await call('recovery/request', 202, { email: admin.email })
  const valid = await call('recovery/request', 202, { email })
  assert.deepEqual(unknown.data, valid.data)
  assert.deepEqual(privileged.data, valid.data)
  await waitForMail(1)
  assert.equal(mailbox[0].email, email)
  const raw = await User.collection.findOne({ _id: tenant._id })
  assert(raw.resetDigest && raw.resetDigest !== mailbox[0].token && raw.resetExpires > new Date())
  await User.updateOne({ _id: tenant._id }, { $set: { resetExpires: new Date(0) } })
  const next = randomUUID()
  const reset = token => call('recovery/reset', null, { email, token, ...pair(next) })
  assert.equal((await reset(mailbox[0].token)).status, 400)
  await call('recovery/request', 202, { email })
  await waitForMail(2)
  await call('recovery/request', 429, { email })
  assert.equal((await reset(mailbox[0].token)).status, 400)
  const race = await Promise.all([reset(mailbox[1].token), reset(mailbox[1].token)])
  assert.deepEqual(race.map(x => x.status).sort(), [204, 400])
  assert.equal((await reset(mailbox[1].token)).status, 400)
  for (const cookie of [one, two]) await call('me', 401, undefined, cookie)
  await call('login', 401, { email, password })
  const fresh = await login(email, next)
  await call('me', 200, undefined, fresh)
  await call('security/password', 403, { currentPassword: password, ...pair(password) }, fresh)
  await call('security/password', 204, { currentPassword: next, ...pair(password) }, fresh)
  await call('me', 401, undefined, fresh)
  const current = await login(email, password)
  console.log('PASS recovery unavailable by default, test mailbox, uniform response, expiry, concurrent single use, CSRF, limits and session revocation')

  const listing = await Property.create({ ...demoProperties[0], ownerId: owner._id, isDemo: false })
  const refs = { propertyId: listing._id, propertyTitle: listing.title, ownerId: owner._id, tenantId: tenant._id }
  const inquiry = await Inquiry.create({ ...refs, message: 'Question' })
  const booking = await Booking.create({ ...refs, moveIn: '2030-01-01', moveOut: '2030-02-01', durationMonths: 1 })
  const details = 'Example report'
  await call('cases', 401, { kind: 'support', details })
  await call('cases', 400, { kind: 'support', details, requester: admin.id }, current)
  await call('cases', 400, { kind: 'support', details: ' ' }, current)
  await call('cases', 201, { kind: 'support', details }, current)
  const report = { kind: 'user', reference: inquiry.id, details }
  await call('cases', 404, report, other)
  await call('cases', 201, report, current)
  const id = (await call('cases', 201, { kind: 'property', reference: listing.id, details }, current)).data.id
  await call('admin/cases', 403, undefined, current)
  const queue = (await call('admin/cases', 200, undefined, staff)).data.items
  assert.equal(queue.length, 3)
  assert.equal(queue.find(x => x.kind === 'user').subject, owner.id)
  assert.equal((await call('cases', 200, undefined, other)).data.total, 0)
  const decision = { currentPassword: password, response: 'Reviewed', status: 'resolved' }
  const review = 'admin/cases/' + id
  await call(review, 403, decision, other, 'PATCH')
  await call(review, 403, { ...decision, currentPassword: next }, staff, 'PATCH')
  await call(review, 204, decision, staff, 'PATCH')
  await call(review, 409, decision, staff, 'PATCH')
  const resolved = (await call('cases', 200, undefined, current)).data.items.find(x => x._id === id)
  assert.equal(resolved.response, 'Reviewed')
  assert(!resolved.subject && !resolved.reviewer)
  console.log('PASS scoped support and reporting, outsider denial, administrator reauthentication, private reply and concurrent-state protection')

  const del = { currentPassword: password, confirm: true }
  await call('security/deletion', 403, del, staff)
  await call('security/deletion', 400, { ...del, confirm: false }, other)
  await call('security/deletion', 403, { ...del, currentPassword: next }, other)
  const req = (await call('security/deletion', 201, del, current)).data
  await call('security/deletion', 409, del, current)
  await call('cases/' + req.id + '/withdraw', 409, {}, other, 'PATCH')
  await call('cases/' + req.id + '/withdraw', 204, {}, current, 'PATCH')
  const second = (await call('security/deletion', 201, del, current)).data
  await call('admin/cases/' + second.id, 409, decision, staff, 'PATCH')
  await call('admin/cases/' + second.id, 204, { ...decision, status: 'referred' }, staff, 'PATCH')
  assert.equal((await SupportCase.findById(second.id)).status, 'referred')
  assert.equal(await User.countDocuments(), 4)
  assert(await Booking.exists({ _id: booking._id }))
  assert(await Inquiry.exists({ _id: inquiry._id }))
  console.log('PASS confirmed deletion requests, duplicate prevention, withdrawal, referral and intact account, booking and inquiry')
} finally {
  if (server?.listening) await new Promise(done => server.close(done))
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName && /^bodima_completion_[a-f0-9]{32}$/.test(dbName)) {
    await mongoose.connection.dropDatabase()
  }
  await mongoose.disconnect()
}
