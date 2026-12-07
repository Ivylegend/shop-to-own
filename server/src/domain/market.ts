import type { CoinGecko, RwaDetail, TokenPrice } from '../adapters/coingecko.js'
import type { BrandEntry } from './brands.js'

/** Below this much pooled liquidity we do not offer a purchase: price impact would be unreasonable. */
export const MIN_TRADABLE_LIQUIDITY_USD = 5_000

export interface TokenizedVersion {
  coinId: string
  symbol: string
  name: string
  issuerId: string | null
  issuerName: string | null
  mint: string
  priceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
  tradable: boolean
}

export interface CompanyMarket {
  rwaId: string
  name: string
  ticker: string
  imageUrl: string | null
  /** Aggregated tokenized price across all chains and issuers (CoinGecko RWA data). */
  tokenizedPriceUsd: number | null
  tokenizedChange30dPct: number | null
  /** Every Solana version, most liquid first. */
  solana: TokenizedVersion[]
  /** Number of tokenized versions on other chains, for context. */
  otherChainVersions: number
  status: 'tradable' | 'illiquid' | 'not-on-solana'
  dataUpdatedAt: string | null
}

export function solanaTokens(rwa: RwaDetail) {
  return rwa.tokens
    .filter((t) => typeof t.platforms.solana === 'string' && t.platforms.solana.length > 0)
    .map((t) => ({ token: t, mint: t.platforms.solana as string }))
}

export function buildCompanyMarket(rwa: RwaDetail, prices: Map<string, TokenPrice>): CompanyMarket {
  const sol = solanaTokens(rwa)
  const versions: TokenizedVersion[] = sol
    .map(({ token, mint }) => {
      const p = prices.get(mint)
      const liquidityUsd = p?.liquidityUsd ?? null
      return {
        coinId: token.id,
        symbol: token.symbol.toUpperCase(),
        name: token.name,
        issuerId: token.issuer_details?.id ?? null,
        issuerName: token.issuer_details?.name ?? null,
        mint,
        priceUsd: p?.priceUsd ?? null,
        change24hPct: p?.change24hPct ?? null,
        liquidityUsd,
        tradable: (liquidityUsd ?? 0) >= MIN_TRADABLE_LIQUIDITY_USD && (p?.priceUsd ?? 0) > 0,
      }
    })
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))

  const status: CompanyMarket['status'] = versions.some((v) => v.tradable)
    ? 'tradable'
    : versions.length
      ? 'illiquid'
      : 'not-on-solana'

  return {
    rwaId: rwa.id,
    name: rwa.name,
    ticker: rwa.symbol.toUpperCase(),
    imageUrl: rwa.image?.large ?? rwa.image?.small ?? null,
    tokenizedPriceUsd: rwa.tokenized_market_data?.current_price ?? null,
    tokenizedChange30dPct: rwa.tokenized_market_data?.price_change_percentage_30d_in_currency ?? null,
    solana: versions,
    otherChainVersions: rwa.tokens.length - sol.length,
    status,
    dataUpdatedAt: rwa.tokenized_market_data?.last_updated ?? rwa.last_updated ?? null,
  }
}

export async function loadCompanyMarket(cg: CoinGecko, rwaId: string) {
  const { value: rwa, storedAt } = await cg.rwa(rwaId)
  const prices = await cg.solanaPrices(solanaTokens(rwa).map((t) => t.mint))
  return { market: buildCompanyMarket(rwa, prices), storedAt }
}

export interface Alternative {
  brand: string
  company: string
  rwaId: string
  ticker: string
  imageUrl: string | null
  priceUsd: number | null
  liquidityUsd: number | null
  reason: 'same-sector' | 'widely-held'
}

/** Well-known, liquid tokenized stocks used when nothing in the same sector is tradable. */
const WIDELY_HELD = ['apple', 'amazon', 'alphabet-class-a', 'microsoft']

/**
 * Closest tokenized options for a company that cannot be bought here: tradable Solana versions of
 * companies in the same sector first, then a few widely held names. Availability is checked live.
 */
export async function findAlternatives(
  cg: CoinGecko,
  brands: BrandEntry[],
  sector: string | null,
  excludeRwaId: string | null,
  limit = 3,
): Promise<Alternative[]> {
  const seen = new Set<string>(excludeRwaId ? [excludeRwaId] : [])
  const candidates: Array<{ rwaId: string; reason: Alternative['reason'] }> = []
  for (const b of brands) {
    if (b.sector === sector && b.rwaId && !seen.has(b.rwaId)) {
      seen.add(b.rwaId)
      candidates.push({ rwaId: b.rwaId, reason: 'same-sector' })
    }
  }
  for (const id of WIDELY_HELD) {
    if (!seen.has(id)) {
      seen.add(id)
      candidates.push({ rwaId: id, reason: 'widely-held' })
    }
  }

  const out: Alternative[] = []
  for (const c of candidates) {
    if (out.length >= limit) break
    try {
      const { market } = await loadCompanyMarket(cg, c.rwaId)
      const best = market.solana.find((v) => v.tradable)
      if (!best) continue
      const brand = brands.find((b) => b.rwaId === c.rwaId)
      out.push({
        brand: brand?.brand ?? market.name,
        company: brand?.company ?? market.name,
        rwaId: market.rwaId,
        ticker: market.ticker,
        imageUrl: market.imageUrl,
        priceUsd: best.priceUsd,
        liquidityUsd: best.liquidityUsd,
        reason: c.reason,
      })
    } catch {
      // One failing lookup must not hide the other alternatives.
    }
  }
  return out
}
