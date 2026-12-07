import type { Deps } from './app.js'
import { findAlternatives } from './domain/market.js'

/**
 * Keeps the cache warm for the slowest responses: alternative suggestions, which check several companies
 * live. Runs one sector at a time so it stays well inside the outgoing CoinGecko rate limit.
 */
export async function warmCache(deps: Deps, log: { warn: (o: object, m: string) => void }) {
  const sectors = [...new Set(deps.brands.map((b) => b.sector))]
  for (const sector of [null, ...sectors]) {
    try {
      await findAlternatives(deps.cg, deps.brands, sector, null)
    } catch (err) {
      log.warn({ sector, err: err instanceof Error ? err.message : String(err) }, 'cache warm-up step failed')
    }
  }
}

export const WARM_INTERVAL_MS = 9 * 60_000
