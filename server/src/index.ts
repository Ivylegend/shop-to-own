import { buildApp, createDeps } from './app.js'
import { loadConfig } from './config.js'

const config = loadConfig()
const app = await buildApp(createDeps(config))

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down')
  await app.close()
  process.exit(0)
}
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))

await app.listen({ port: config.PORT, host: config.HOST })
