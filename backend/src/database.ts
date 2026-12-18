import mongoose from 'mongoose'

export class DatabaseConfigError extends Error {
  constructor(readonly issue: 'missing' | 'profile' | 'uri' | 'database' | 'options') {
    super('Invalid Atlas deployment configuration.')
  }
}

export function databaseTarget(env: NodeJS.ProcessEnv) {
  const uri = env.MONGODB_URI?.trim()
  if (!uri) throw new DatabaseConfigError('missing')
  if (env.NODE_ENV !== 'production') {
    if (env.DEPLOYMENT_ENV) throw new DatabaseConfigError('profile')
    return { uri, dbName: 'bodima' }
  }
  if (env.DEPLOYMENT_ENV !== 'production' && env.DEPLOYMENT_ENV !== 'staging') {
    throw new DatabaseConfigError('profile')
  }
  const dbName = 'bodima_' + env.DEPLOYMENT_ENV
  const url = URL.parse(uri)
  // Restrict this deployment profile to Atlas SRV URIs. No TLS overrides.
  if (!url || url.protocol !== 'mongodb+srv:' || !/^[a-z0-9.-]+\.mongodb\.net$/i.test(url.hostname)
    || !url.username || !url.password || url.port || url.hash) {
    throw new DatabaseConfigError('uri')
  }
  if (url.pathname !== '/' + dbName) throw new DatabaseConfigError('database')
  if (env.DEPLOYMENT_ENV === 'production' &&
    (url.hostname !== env.PRODUCTION_ATLAS_HOST || /(^|[.-])staging([.-]|$)/i.test(url.hostname))) {
    throw new DatabaseConfigError('profile')
  }
  if ([...url.searchParams].some(([key, value]) => !(
    (key === 'retryWrites' && value === 'true') || (key === 'w' && value === 'majority')
    || (key === 'authSource' && value === 'admin') || key === 'appName'
  ))) {
    throw new DatabaseConfigError('options')
  }
  return { uri, dbName }
}

export async function connectDatabase() {
  const { uri, dbName } = databaseTarget(process.env)
  await mongoose.connect(uri, {
    dbName,
    ...(process.env.NODE_ENV === 'production' ? { tls: true, maxPoolSize: 10 } : {}),
    serverSelectionTimeoutMS: 5000,
    bufferCommands: false,
  })
}
