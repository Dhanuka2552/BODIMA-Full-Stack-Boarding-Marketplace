import { createApp } from './app.js'
import { authSecret } from './auth/router.js'
import { AuthSession, User } from './auth/user.js'
import { connectDatabase, databaseName } from './database.js'
import { Property } from './property.js'
import { Booking, Inquiry } from './requests/models.js'
import { startNotificationDelivery } from './communication/delivery.js'
import { Message, Notification } from './communication/models.js'

const host = process.env.HOST || 'localhost'
const port = Number(process.env.PORT || 5000)

async function start() {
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

  let app: ReturnType<typeof createApp>
  try {
    app = createApp()
  } catch {
    console.error('Set APP_ORIGINS to comma-separated exact web origins (HTTPS in production).')
    process.exitCode = 1
    return
  }

  try {
    await connectDatabase()
    await Promise.all([User.init(), AuthSession.init(), Property.init(), Booking.init(), Inquiry.init(), Message.init(), Notification.init()])
    console.log('MongoDB connected to %s.', databaseName)
  } catch {
    console.error('MongoDB startup failed. Check the URI, access, and index configuration.')
    process.exit(1)
  }

  app.listen(port, host, (error?: Error) => {
    if (error) {
      console.error('BODIMA API could not listen on %s:%d. %s', host, port, error.message)
      process.exit(1)
    }
    startNotificationDelivery()
    console.log('BODIMA API listening on %s:%d', host, port)
  })
}

void start()
