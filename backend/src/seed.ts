import mongoose from 'mongoose'
import { connectDatabase } from './database.js'
import { demoProperties } from './seed-data.js'
import { Property } from './property.js'

async function seed() {
  await connectDatabase()
  await Property.init()

  let inserted = 0
  for (const entry of demoProperties) {
    const property = new Property(entry)
    await property.validate()

    const key = { demoSeedKey: entry.demoSeedKey }
    try {
      const result = await Property.updateOne(key, { $setOnInsert: { ...entry, updatedAt: new Date() } }, {
        upsert: true,
        timestamps: { createdAt: true, updatedAt: false },
      })
      inserted += result.upsertedCount
    } catch (error) {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000 || !await Property.exists(key)) throw error
    }
  }
  console.log('Demo seed complete. Inserted %d, retained %d.', inserted, demoProperties.length - inserted)
}

seed().catch(() => {
  console.error('Demo seed failed. Check the MongoDB connection and property schema.')
  process.exitCode = 1
}).finally(() => mongoose.disconnect())
