import mongoose from 'mongoose'
import { hashPassword } from '../auth/password.js'
import { User } from '../auth/user.js'
import { accountInput, strongPassword } from '../auth/validation.js'
import { connectDatabase } from '../database.js'
import { HttpError } from '../http-error.js'

async function createAdmin() {
  const password = strongPassword(process.env.BODIMA_ADMIN_PASSWORD)
  const profile = accountInput({
    fullName: process.env.BODIMA_ADMIN_NAME,
    email: process.env.BODIMA_ADMIN_EMAIL,
    phone: process.env.BODIMA_ADMIN_PHONE,
  })

  await connectDatabase()
  await User.init()
  if (await User.exists({ email: profile.email })) throw new HttpError(409, 'That email is already registered. Existing accounts were retained.')
  const passwordHash = await hashPassword(password)
  await User.create({ ...profile, passwordHash, role: 'admin' })
  console.log('Local administrator account created.')
}

createAdmin().catch((error: unknown) => {
  if (error instanceof HttpError) console.error(error.message)
  else if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
    console.error('That email is already registered. Existing accounts were retained.')
  } else console.error('Unable to create an administrator. Check the local database configuration.')
  process.exitCode = 1
}).finally(() => mongoose.disconnect())
