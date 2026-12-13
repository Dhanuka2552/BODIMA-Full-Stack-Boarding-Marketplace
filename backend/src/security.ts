export function applicationOrigins(production: boolean, configured?: string): Set<string> {
  if (!configured?.trim() && !production) {
    return new Set(['http://localhost:5173', 'http://127.0.0.1:5173'])
  }

  const origins = (configured ?? '').split(',').map(value => value.trim())
  for (const origin of origins) {
    const url = URL.parse(origin)
    if (!url || url.origin !== origin || url.hostname.includes('*') || !['https:', 'http:'].includes(url.protocol)
      || (production && url.protocol !== 'https:')) {
      throw new Error('APP_ORIGINS must contain comma-separated exact web origins (HTTPS in production).')
    }
  }
  return new Set(origins)
}
