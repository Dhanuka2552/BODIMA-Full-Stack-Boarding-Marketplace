import { DatabaseConfigError } from './database.js'

const configurationCodes = {
  missing: 'DB_CONFIG_MISSING',
  profile: 'DB_PROFILE_INVALID',
  uri: 'DB_URI_INVALID',
  database: 'DB_NAME_MISMATCH',
  options: 'DB_OPTIONS_INVALID',
} as const

// Neither the driver error nor any of its fields are returned to the logger.
// Mongoose can replace the outer message and nest individual failures under
// reason.servers or cause.servers. Prefer concrete causes over wrapper errors.
function classify(error: unknown, initializing: boolean) {
  const pending: unknown[] = [error]
  const seen = new Set<unknown>()
  let network = false
  let timeout = false
  let selection = false
  for (let i = 0; i < pending.length && i < 48; i++) {
    const item = pending[i]
    if (!item || typeof item !== 'object' || seen.has(item)) continue
    seen.add(item)
    const e = item as Record<string, unknown>
    const code = typeof e.code === 'string' ? e.code : ''
    const message = typeof e.message === 'string' ? e.message.slice(0, 512) : ''
    if (item instanceof DatabaseConfigError && Object.hasOwn(configurationCodes, item.issue)) {
      return configurationCodes[item.issue]
    }
    if (e.name === 'MongoParseError' || e.name === 'URIError' || code === 'ERR_INVALID_URL') return 'DB_URI_INVALID'
    if (e.code === 18 || e.codeName === 'AuthenticationFailed' || e.name === 'MongoAuthenticationError'
      || (e.code === 8000 && /bad auth|authentication failed/i.test(message))) return 'DB_AUTH_FAILED'
    if (e.code === 13 || e.codeName === 'Unauthorized') return 'DB_ACCESS_DENIED'
    if (initializing && (e.code === 85 || e.code === 86)) return 'DB_INDEX_CONFLICT'
    if (initializing && e.code === 11000) return 'DB_INDEX_DUPLICATE_KEY'
    if (initializing && (e.code === 67 || e.code === 68 || e.codeName === 'IndexBuildAborted')) return 'DB_INDEX_FAILED'
    if (/^(ENOTFOUND|ENODATA|EAI_AGAIN|ESERVFAIL|ETIMEOUT|EREFUSED)$/.test(code)
      || (typeof e.syscall === 'string' && /^(querySrv|queryTxt|getaddrinfo)$/i.test(e.syscall))) return 'DB_DNS_FAILED'
    if (/^(ERR_TLS_|ERR_SSL_|CERT_|UNABLE_TO_VERIFY_|UNABLE_TO_GET_ISSUER_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)/.test(code)
      || e.codeName === 'SSLHandshakeFailed'
      || /certificate verify failed|tlsv1 alert|ssl routines|tls handshake/i.test(message)) return 'DB_TLS_FAILED'
    if (e.name === 'MongoNetworkTimeoutError' || e.name === 'MongoOperationTimeoutError'
      || code === 'ETIMEDOUT' || /server selection timed out/i.test(message)) timeout = true
    if (e.name === 'MongoNetworkError' || /^(ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|EPIPE)$/.test(code)) network = true
    if (e.name === 'MongooseServerSelectionError' || e.name === 'MongoServerSelectionError') selection = true
    pending.push(e.cause, e.reason, e.errorResponse)
    if (e.servers instanceof Map) {
      for (const server of e.servers.values()) {
        if (pending.length >= 48) break
        pending.push(server?.error)
      }
    }
  }
  if (timeout) return 'DB_CONNECTION_TIMEOUT'
  if (network) return 'DB_NETWORK_FAILED'
  if (selection) return 'DB_SERVER_SELECTION_FAILED'
  return initializing ? 'DB_MODEL_INIT_FAILED' : 'DB_STARTUP_UNKNOWN'
}

export function databaseDiagnostic(error: unknown, initializing = false) {
  try {
    const code = classify(error, initializing)
    const configuration = error instanceof DatabaseConfigError || code === 'DB_URI_INVALID'
    const stage = initializing ? 'MODEL_INIT' : configuration ? 'CONFIGURATION' : 'CONNECTION'
    return { stage, code }
  } catch {
    // Malformed driver metadata must never expose the original error.
    return { stage: initializing ? 'MODEL_INIT' : 'CONNECTION', code: 'DB_STARTUP_UNKNOWN' }
  }
}
