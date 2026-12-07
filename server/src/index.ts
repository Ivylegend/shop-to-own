import { buildApp, createDeps } from './app.js'
import { loadConfig } from './config.js'
import { WARM_INTERVAL_MS, warmCache } from './warm.js'

const config = loadConfig()
const deps = createDeps(config)
const app = await buildApp(deps)

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'shutting down')
  await app.close()
  process.exit(0)
}
process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT', () => void shutdown('SIGINT'))

await app.listen({ port: config.PORT, host: config.HOST })

// Warm in the background after start-up, then before the 10-minute metadata cache expires.
void warmCache(deps, app.log)
setInterval(() => void warmCache(deps, app.log), WARM_INTERVAL_MS).unref()
