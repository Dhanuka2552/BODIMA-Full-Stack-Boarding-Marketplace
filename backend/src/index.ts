import { initializeCounters } from './limits.js'
import { SupportCase } from './support.js'
import { writeSync } from 'node:fs'
import { createApp } from './app.js'
import { renderMode } from './render.js'
import { authSecret } from './auth/router.js'
import { AuthSession, User } from './auth/user.js'
import mongoose from 'mongoose'
import { connectDatabase } from './database.js'
import { databaseDiagnostic } from './database-diagnostics.js'
import { checkUploadStorage } from './owner/images.js'
import { Property } from './property.js'
import { Booking, Inquiry } from './requests/models.js'
import { startNotificationDelivery } from './communication/delivery.js'
import { Message, Notification } from './communication/models.js'

const host = process.env.HOST || 'localhost'
const port = Number(process.env.PORT || 5000)

async function start() {
  let render: boolean
  try {
    render = renderMode()
  } catch {
    console.error('Invalid Render staging profile.')
    process.exitCode = 1
    return
  }
  if (process.env.NODE_ENV && !['production', 'development', 'test'].includes(process.env.NODE_ENV)) {
    console.error('Invalid NODE_ENV.')
    process.exitCode = 1
    return
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('PORT must be an integer between 1 and 65535.')
    process.exitCode = 1
    return
  }

  try {
    authSecret()
  } catch {
    console.error('Set JWT_SECRET to at least 32 random bytes encoded as hex.')
    process.exitCode = 1
    return
  }

  if (process.env.NODE_ENV === 'production') {
    if (!render && (host !== '127.0.0.1' || process.env.TRUST_PROXY !== 'loopback')) {
      console.error('Production requires HOST=127.0.0.1 and TRUST_PROXY=loopback.')
      process.exitCode = 1
      return
    }
    try {
      await checkUploadStorage()
    } catch {
      console.error('Production upload storage is unavailable.')
      process.exitCode = 1
      return
    }
  }

  let app: ReturnType<typeof createApp>
  try {
    app = createApp()
  } catch {
    console.error('Check APP_ORIGINS, staging access and frontend build.')
    process.exitCode = 1
    return
  }

  const models = { User, AuthSession, Property, Booking, Inquiry, Message, Notification, SupportCase }
  function failStartup(error: unknown, model?: keyof typeof models | 'RateCounter'): never {
    const { stage, code } = databaseDiagnostic(error, model !== undefined)
    // Only fixed labels and local model keys may reach the log. Flush before exiting.
    const event = { event: 'database_startup_failed', stage, code, model }
    writeSync(2, JSON.stringify(event) + '\n')
    process.exit(1)
  }

  try {
    await connectDatabase()
  } catch (error) {
    failStartup(error)
  }
  await Promise.all((Object.keys(models) as (keyof typeof models)[]).map(async name => {
    try {
      await models[name].init()
    } catch (error) {
      failStartup(error, name)
    }
  }))
  if (process.env.NODE_ENV === 'production') {
    try {
      await initializeCounters()
    } catch (error) {
      failStartup(error, 'RateCounter')
    }
  }
  console.log('MongoDB connected and indexes initialized.')

  const server = app.listen(port, host, (error?: Error) => {
    if (error) {
      console.error('BODIMA API could not listen on %s:%d. %s', host, port, error.message)
      process.exit(1)
    }
    const stopDelivery = startNotificationDelivery()
    let stopping = false
    function shutdown() {
      if (stopping) return
      stopping = true
      const timer = setTimeout(() => process.exit(1), 30000)
      timer.unref()
      server.close(async () => {
        try {
          await stopDelivery()
          await mongoose.disconnect()
          console.log('API stopped.')
        } catch {
          console.error('API shutdown failed.')
          process.exitCode = 1
        }
      })
    }
    process.once('SIGTERM', shutdown)
    process.once('SIGINT', shutdown)
    console.log('BODIMA API listening on %s:%d', host, port)
  })
}

void start()
