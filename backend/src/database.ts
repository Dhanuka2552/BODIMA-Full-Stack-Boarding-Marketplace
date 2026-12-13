import mongoose from 'mongoose'

export function databaseTarget(env: NodeJS.ProcessEnv) {
  const uri = env.MONGODB_URI?.trim()
  if (!uri) throw new Error('Missing database configuration.')
  if (env.NODE_ENV !== 'production') {
    if (env.DEPLOYMENT_ENV) throw new Error('Deployment requires production mode.')
    return { uri, dbName: 'bodima' }
  }
  if (env.DEPLOYMENT_ENV !== 'production' && env.DEPLOYMENT_ENV !== 'staging') {
    throw new Error('Explicit deployment environment required.')
  }
  const dbName = 'bodima_' + env.DEPLOYMENT_ENV
  const url = URL.parse(uri)
  // Restrict this deployment profile to Atlas SRV URIs. No TLS overrides.
  if (!url || url.protocol !== 'mongodb+srv:' || !/^[a-z0-9.-]+\.mongodb\.net$/i.test(url.hostname)
    || !url.username || !url.password || url.port || url.hash || url.pathname !== '/' + dbName
    || [...url.searchParams].some(([key, value]) => !(
      (key === 'retryWrites' && value === 'true') || (key === 'w' && value === 'majority')
      || (key === 'authSource' && value === 'admin') || key === 'appName'
    ))) {
    throw new Error('Invalid Atlas deployment configuration.')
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
