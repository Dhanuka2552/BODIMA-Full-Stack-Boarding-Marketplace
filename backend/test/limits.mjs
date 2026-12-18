import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import express from 'express'
import mongoose from 'mongoose'
import { initializeCounters, protectedLimit } from '../dist/limits.js'

process.env.NODE_ENV = 'production'
const child = process.argv[2]
const dbName = child || 'bodima_limits_' + randomUUID().replaceAll('-', '')
assert.match(dbName, /^bodima_limits_[a-f0-9]{32}$/)
if (!child) process.env.JWT_SECRET = randomUUID() + randomUUID()
await mongoose.connect('mongodb://127.0.0.1:27017', { dbName, serverSelectionTimeoutMS: 3000 })
const db = mongoose.connection.db
const rows = db.collection('rate_counters')
const app = express()
const policy = { windowMs: 900000, limit: 4, legacyHeaders: false, standardHeaders: 'draft-8' }
for (const route of ['a', 'b', 'c']) {
  app.get('/' + route, protectedLimit('gate', policy), (_, res) => res.sendStatus(204))
}
app.get('/login', protectedLimit('login', { ...policy, skipSuccessfulRequests: true }), (_, res) => res.sendStatus(204))
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const call = path => fetch('http://127.0.0.1:' + server.address().port + '/' + path)
try {
  await initializeCounters()
  if (child) {
    assert.equal((await call('a')).status, 429)
  } else {
    assert.equal((await rows.indexes()).find(i => i.key.expiresAt)?.expireAfterSeconds, 0)
    const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => call(i % 2 ? 'a' : 'b')))
    assert.equal(responses.filter(r => r.status === 204).length, 4)
    assert.equal(responses.filter(r => r.status === 429 && +r.headers.get('retry-after') > 0).length, 4)
    const [row] = await rows.find().toArray()
    assert.deepEqual(Object.keys(row).sort(), ['_id', 'expiresAt', 'hits'])
    assert.match(row._id, /^gate:[0-9]+$/)
    assert.equal(row.hits, 5)
    const restart = spawnSync(process.execPath, [process.argv[1], dbName], { timeout: 15000, windowsHide: true })
    assert.equal(restart.status, 0, restart.stderr.toString())
    await rows.updateOne({ _id: row._id }, { $set: { expiresAt: new Date(0) } })
    assert.equal((await call('c')).status, 204)
    assert.equal((await rows.findOne({ _id: row._id })).hits, 1)
    assert.equal((await call('login')).status, 204)
    for (let i = 0; i < 50 && !await rows.findOne({ hits: 0 }); i++) await delay(20)
    assert.equal(await rows.countDocuments({ hits: 0 }), 1)
    await mongoose.disconnect()
    assert.equal((await call('c')).status, 503)
    console.log('PASS concurrent quotas, 429, restart, expiry, refund, privacy and disconnected 503')
    await mongoose.connect('mongodb://127.0.0.1:27017', { dbName })
    const recovered = mongoose.connection.db.collection('rate_counters')
    assert.equal((await call('c')).status, 204)
    await recovered.updateMany({}, { $set: { expiresAt: new Date(0) } })
    for (let i = 0; i < 90 && await recovered.countDocuments(); i++) await delay(1000)
    assert.equal(await recovered.countDocuments(), 0)
    console.log('PASS reconnect and MongoDB TTL deletion')
  }
} finally {
  server.close()
  if (!child && mongoose.connection.name === dbName && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase()
  }
  await mongoose.disconnect()
}
