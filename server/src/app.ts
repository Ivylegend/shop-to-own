import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance } from 'fastify'
import { ZodError } from 'zod'
import { CoinGecko } from './adapters/coingecko.js'
import { Jupiter } from './adapters/jupiter.js'
import { OpenFoodFacts } from './adapters/openfoodfacts.js'
import { Seeker } from './adapters/seeker.js'
import { SolanaRpc } from './adapters/solana-rpc.js'
import type { Config } from './config.js'
import { loadBrands, type BrandEntry } from './domain/brands.js'
import { loadOwnership } from './domain/ownership.js'
import { TtlCache } from './lib/cache.js'
import { BadRequestError, type FetchLike, NotFoundError, UpstreamError } from './lib/http.js'
import { registerRoutes } from './routes/index.js'

export interface Deps {
  config: Config
  cache: TtlCache
  cg: CoinGecko
  off: OpenFoodFacts
  jupiter: Jupiter
  rpc: SolanaRpc
  seeker: Seeker
  brands: BrandEntry[]
  ownership: ReturnType<typeof loadOwnership>
  startedAt: number
}

export function createDeps(config: Config, fetchImpl: FetchLike = fetch): Deps {
  const cache = new TtlCache()
  return {
    config,
    cache,
    cg: new CoinGecko(config, cache, fetchImpl),
    off: new OpenFoodFacts(config.OFF_BASE_URL, cache, fetchImpl),
    jupiter: new Jupiter(config.JUPITER_BASE_URL, config.JUPITER_API_KEY, fetchImpl),
    rpc: new SolanaRpc(config.SOLANA_RPC_URL, fetchImpl),
    seeker: new Seeker(config.SOLANA_RPC_URL, cache),
    brands: loadBrands(),
    ownership: loadOwnership(),
    startedAt: Date.now(),
  }
}

export async function buildApp(deps: Deps): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      deps.config.LOG_LEVEL === 'silent'
        ? false
        : {
            level: deps.config.LOG_LEVEL,
            // Never log headers or bodies: requests can carry wallet addresses and upstream keys live in headers.
            serializers: {
              req: (req) => ({ method: req.method, url: redactUrl(req.url) }),
              res: (res) => ({ statusCode: res.statusCode }),
            },
          },
    trustProxy: true,
    bodyLimit: 256 * 1024,
  })

  const origins = deps.config.CORS_ORIGINS?.split(',').map((o) => o.trim()).filter(Boolean) ?? []
  // The Android app sends no Origin header, so CORS only matters for browsers. Allow none by default.
  await app.register(cors, { origin: origins.length ? origins : false, methods: ['GET', 'POST'] })
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' })

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.status(400).send({ error: 'bad_request', message: 'Invalid input', issues: err.issues.map((i) => i.path.join('.') + ': ' + i.message) })
    }
    if (err instanceof BadRequestError) return reply.status(400).send({ error: 'bad_request', message: err.message })
    if (err instanceof NotFoundError) return reply.status(404).send({ error: 'not_found', message: err.message })
    if (err instanceof UpstreamError) {
      req.log.warn({ upstream: err.upstream, status: err.status }, 'upstream error')
      return reply.status(502).send({ error: 'upstream_unavailable', upstream: err.upstream, message: 'A data source did not respond. Try again shortly.' })
    }
    const status = (err as { statusCode?: number }).statusCode
    if (status && status < 500) return reply.status(status).send({ error: 'request_error', message: (err as Error).message })
    req.log.error({ err: { name: (err as Error).name, message: (err as Error).message } }, 'unhandled error')
    return reply.status(500).send({ error: 'internal', message: 'Something went wrong on our side.' })
  })

  await registerRoutes(app, deps)
  return app
}

/** Wallet addresses in paths are not secret, but there is no reason to keep them in logs. */
function redactUrl(url: string) {
  return url.replace(/[1-9A-HJ-NP-Za-km-z]{32,44}/g, (m) => `${m.slice(0, 4)}…`)
}
