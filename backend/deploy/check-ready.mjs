import { readFileSync } from 'node:fs'
import { get } from 'node:https'

// Always connect through the local proxy, with the real hostname for SNI and TLS.
const origin = new URL(process.env.CHECK_ORIGIN)
if (origin.protocol !== 'https:' || origin.origin !== process.env.CHECK_ORIGIN) throw Error('Invalid CHECK_ORIGIN')
const ca = process.env.CHECK_CA_FILE ? readFileSync(process.env.CHECK_CA_FILE) : undefined
const req = get({
  hostname: '127.0.0.1', servername: origin.hostname, port: origin.port || 443,
  headers: { host: origin.host }, path: '/api/ready', ca, signal: AbortSignal.timeout(8000),
}, response => {
  let body = ''
  response.setEncoding('utf8')
  response.on('data', part => { body += part })
  response.on('error', fail)
  response.on('end', () => {
    try {
      if (response.statusCode !== 200 || JSON.parse(body).status !== 'ready') fail()
    } catch { fail() }
  })
})
req.on('error', fail)

function fail() {
  console.error('BODIMA HTTPS readiness failed')
  process.exitCode = 1
}
