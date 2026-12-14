import type { FastifyInstance } from 'fastify'
import type { Deps } from '../app.js'
import { authRoutes, identityRoutes } from './auth.js'
import { catalogRoutes } from './catalog.js'
import { tradeRoutes } from './trade.js'

export async function registerRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/health', { config: { rateLimit: false } }, async () => ({
    status: 'ok',
    uptimeSeconds: Math.round((Date.now() - deps.startedAt) / 1000),
    cacheEntries: deps.cache.size,
    brands: deps.brands.length,
  }))
  await catalogRoutes(app, deps)
  await tradeRoutes(app, deps)
  await authRoutes(app, deps)
  await identityRoutes(app, deps)
}
