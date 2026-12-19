import type { Express } from 'express'
import { rateLimit } from 'express-rate-limit'
import { existsSync } from 'node:fs'
import { demoProperties } from './seed-data.js'

// Called only after Render's HTTPS and host checks. No session or database middleware.
export function mountPortfolio(app: Express, root: string) {
  if (!existsSync(root + 'demo/index.html')) throw new Error('Missing portfolio build.')
  const pages = new Set(['/', '/login', '/register', '/tenant', '/owner', '/admin', '/account',
    '/admin/properties', '/admin/users', '/admin/cases', '/notifications', '/messages',
    '/support', '/terms', '/privacy', '/guidelines', '/policies', ...demoProperties.map(room =>
    '/properties/' + room.demoSeedKey.slice('phase-2-'.length))])
  const images = new Set<string>(['/favicon.svg', '/images/hero.webp',
    '/images/room-study.webp', '/images/room-twin.webp', '/images/room-dining.webp', '/images/room-bath.webp',
    ...demoProperties.map(room => room.images[0].src)])
  const limit = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false })

  // Terminal allowlist. No public static-root mount, API proxy or SPA fallback.
  app.use('/demo', limit, (req, res) => {
    res.set({
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Cross-Origin-Resource-Policy': 'same-origin',
    })
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.set('Allow', 'GET, HEAD').sendStatus(405)
      return
    }
    const path = req.path
    let file: string
    if (pages.has(path) || /^\/(?:admin\/properties|properties|messages)\/[a-f0-9]{24}$/.test(path)) file = 'demo/index.html'
    else if (images.has(path)) file = path.slice(1)
    else if (/^\/assets\/(?:index-[\w-]+\.(?:js|css)|poppins-latin-(?:400|600|700)-normal-[\w-]+\.woff2?)$/.test(path)) {
      file = 'demo' + path
    } else {
      res.sendStatus(404)
      return
    }
    res.sendFile(file, { root, cacheControl: false }, error => {
      if (error && !res.headersSent) res.sendStatus(404)
    })
  })
}
