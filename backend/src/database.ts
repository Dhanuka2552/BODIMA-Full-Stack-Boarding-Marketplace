import mongoose from 'mongoose'

export const databaseName = 'bodima'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) throw new Error('MONGODB_URI is required.')

  await mongoose.connect(uri, {
    dbName: databaseName,
    serverSelectionTimeoutMS: 5000,
    bufferCommands: false,
  })
}
