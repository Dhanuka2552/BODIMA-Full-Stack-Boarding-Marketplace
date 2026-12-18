import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import console from 'node:console'
import { randomBytes } from 'node:crypto'
import process from 'node:process'
import { databaseDiagnostic } from '../dist/database-diagnostics.js'
import { databaseTarget } from '../dist/database.js'

const secret = () => randomBytes(32).toString('hex')
const canary = secret()
const uri = 'mongodb+srv://fixture:' + canary + '@fixture.mongodb.net/bodima_staging'
const profile = { NODE_ENV: 'production', DEPLOYMENT_ENV: 'staging' }
function check(error, code, stage = 'CONNECTION') {
  assert.deepEqual(databaseDiagnostic(error, stage === 'MODEL_INIT'), { stage, code })
}
for (const [input, expected] of [
  ['', 'DB_CONFIG_MISSING'], ['invalid', 'DB_URI_INVALID'],
  [uri + '_other', 'DB_NAME_MISMATCH'], [uri + '?tls=false', 'DB_OPTIONS_INVALID'],
  [uri + '?authSource=other', 'DB_OPTIONS_INVALID'],
]) {
  assert.throws(() => databaseTarget({ ...profile, MONGODB_URI: input }), error => {
    check(error, expected, 'CONFIGURATION')
    return true
  })
}
assert.ok(databaseTarget({ ...profile, MONGODB_URI: uri + '?authSource=admin' }).dbName === 'bodima_staging')
check(new URIError(canary), 'DB_URI_INVALID', 'CONFIGURATION')
check({ name: 'MongoParseError' }, 'DB_URI_INVALID', 'CONFIGURATION')
check({ code: 18 }, 'DB_AUTH_FAILED')
check({ code: 8000, message: 'bad auth : authentication failed ' + canary }, 'DB_AUTH_FAILED')
check({ code: 8000, message: canary }, 'DB_STARTUP_UNKNOWN')
check({ code: 'ECONNREFUSED', syscall: 'querySrv' }, 'DB_DNS_FAILED')
check({ code: 'ENOTFOUND' }, 'DB_DNS_FAILED')
check({ code: 'ECONNRESET' }, 'DB_NETWORK_FAILED')
check({ name: 'MongoNetworkTimeoutError' }, 'DB_CONNECTION_TIMEOUT')
check({ name: 'MongoServerSelectionError' }, 'DB_SERVER_SELECTION_FAILED')
check({ name: 'MongoServerSelectionError', message: 'Server selection timed out' }, 'DB_CONNECTION_TIMEOUT')
check({ cause: { code: 'ERR_TLS_CERT_ALTNAME_INVALID' } }, 'DB_TLS_FAILED')
check({ errorResponse: { code: 13 } }, 'DB_ACCESS_DENIED', 'MODEL_INIT')
for (const [code, expected] of [[85, 'DB_INDEX_CONFLICT'], [86, 'DB_INDEX_CONFLICT'],
  [11000, 'DB_INDEX_DUPLICATE_KEY'], [67, 'DB_INDEX_FAILED'], [0, 'DB_MODEL_INIT_FAILED']]) {
  check({ code, message: canary }, expected, 'MODEL_INIT')
}
const cyclic = { code: canary, name: canary, message: uri }
cyclic.cause = cyclic
check(cyclic, 'DB_STARTUP_UNKNOWN')
check({ get code() { throw Error(canary) } }, 'DB_STARTUP_UNKNOWN')
console.log('PASS URI rules, nested errors, DNS, TLS, network, timeout, auth, permissions, indexes and unknown errors')

// Exercise the real fail-closed startup without contacting any service. Compare the
// entire stderr stream as a boolean so assertion failures cannot echo its contents.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP)$/i.test(key)))
const origin = 'https://fixture.onrender.com'
Object.assign(env, profile, {
  HOST: '0.0.0.0', PORT: '10000', RENDER: 'true', TRUST_PROXY: 'render', APP_ORIGINS: origin,
  RENDER_EXTERNAL_URL: origin, STAGING_ACCESS_PASSWORD: secret(), JWT_SECRET: secret(),
  CLOUDINARY_CLOUD_NAME: 'fixture', CLOUDINARY_API_KEY: '123456', CLOUDINARY_API_SECRET: secret(),
})
const script = `
  import mongoose from 'mongoose'
  import net from 'node:net'
  net.Server.prototype.listen = () => process.exit(91)
  mongoose.connect = async () => {
    const error = new Error(process.env.MONGODB_URI + process.env.CLOUDINARY_API_SECRET)
    if (process.env.PROBE === 'CONNECTION') {
      error.name = 'MongooseServerSelectionError'
      error.reason = {servers: new Map([[process.env.JWT_SECRET, {error: {
        name: 'MongoNetworkError', cause: {code: 'CERT_HAS_EXPIRED'}
      }}]])}
      throw error
    }
    if (process.env.PROBE !== 'MODEL_INIT') process.exit(92)
    for (const model of Object.values(mongoose.models)) {
      model.init = async () => {
        if (model.modelName === 'Booking') throw Object.assign(error, {code: 11000})
      }
    }
  }
  await import('./dist/index.js')
`
for (const [stage, code, model] of [
  ['CONFIGURATION', 'DB_NAME_MISMATCH'],
  ['CONNECTION', 'DB_TLS_FAILED'],
  ['MODEL_INIT', 'DB_INDEX_DUPLICATE_KEY', 'Booking'],
]) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...env, PROBE: stage, MONGODB_URI: stage === 'CONFIGURATION' ? uri + '_other' : uri },
    encoding: 'utf8', windowsHide: true, timeout: 15000,
  })
  assert.equal(result.status, 1, stage)
  const expected = JSON.stringify({ event: 'database_startup_failed', stage, code, model })
  assert.ok(result.stdout === '' && result.stderr.trim() === expected, 'Unexpected output during ' + stage)
}
console.log('PASS all three startup stages exit 1 before listening with only allowlisted fields')
