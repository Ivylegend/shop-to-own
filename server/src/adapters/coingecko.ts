import { z } from 'zod'
import type { Config } from '../config.js'
import { TTL, TtlCache } from '../lib/cache.js'
import { fetchJson, type FetchLike, NotFoundError } from '../lib/http.js'
import { RateLimiter } from '../lib/limiter.js'

/**
 * CoinGecko Pro API adapter. Every endpoint used here was checked against
 * https://docs.coingecko.com/reference/endpoint-overview and called live with an Analyst key:
 *
 *   GET /rwas/list?asset_type=stock
 *   GET /rwas/{id}?tokens=true&tokenized_market_data=true
 *   GET /rwas/{id}/market_chart?days=30
 *   GET /coins/{id}/market_chart?vs_currency=usd&days=30
 *   GET /onchain/simple/networks/solana/token_price/{mints}?include_24hr_price_change=true&include_total_reserve_in_usd=true
 *   GET /onchain/networks/solana/tokens/{mint}/pools
 *   GET /onchain/networks/solana/tokens/{mint}
 *
 * Responses are parsed with Zod and only the fields the app needs are kept.
 */

const rwaListItem = z.object({ id: z.string(), symbol: z.string(), name: z.string(), asset_type: z.string() })
export type RwaListItem = z.infer<typeof rwaListItem>

const imageSet = z.object({ thumb: z.string().optional(), small: z.string().optional(), large: z.string().optional() })

const rwaToken = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  platforms: z.record(z.string(), z.string()).default({}),
  issuer_details: z.object({ id: z.string(), name: z.string() }).nullish(),
})

const nullableNum = z.number().nullish()

const rwaDetail = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  asset_type: z.string(),
  image: imageSet.nullish(),
  tokens: z.array(rwaToken).default([]),
  tokenized_market_data: z
    .object({
      current_price: nullableNum,
      market_cap: nullableNum,
      total_volume: nullableNum,
      price_change_percentage_30d_in_currency: nullableNum,
      last_updated: z.string().nullish(),
    })
    .nullish(),
  last_updated: z.string().nullish(),
})
export type RwaDetail = z.infer<typeof rwaDetail>

const chartSchema = z.object({ prices: z.array(z.tuple([z.number(), z.number()])) })
const rwaChartSchema = z.object({ tokenized_prices: z.array(z.tuple([z.number(), z.number()])) })

const simplePriceSchema = z.object({
  data: z.object({
    attributes: z.object({
      token_prices: z.record(z.string(), z.string().nullable()),
      h24_price_change_percentage: z.record(z.string(), z.string().nullable()).optional(),
      total_reserve_in_usd: z.record(z.string(), z.string().nullable()).optional(),
    }),
  }),
})

const poolSchema = z.object({
  id: z.string(),
  attributes: z.object({
    address: z.string(),
    name: z.string(),
    reserve_in_usd: z.string().nullish(),
    base_token_price_usd: z.string().nullish(),
    quote_token_price_usd: z.string().nullish(),
    pool_created_at: z.string().nullish(),
    volume_usd: z.object({ h24: z.string().nullish() }).partial().nullish(),
  }),
  relationships: z.object({
    base_token: z.object({ data: z.object({ id: z.string() }) }),
    quote_token: z.object({ data: z.object({ id: z.string() }) }),
    dex: z.object({ data: z.object({ id: z.string() }) }),
  }),
})
const poolsSchema = z.object({ data: z.array(poolSchema) })

const onchainTokenSchema = z.object({
  data: z.object({
    attributes: z.object({
      address: z.string(),
      name: z.string(),
      symbol: z.string(),
      decimals: z.number().nullish(),
      image_url: z.string().nullish(),
      coingecko_coin_id: z.string().nullish(),
    }),
  }),
})

export interface TokenPrice {
  mint: string
  priceUsd: number | null
  change24hPct: number | null
  liquidityUsd: number | null
}

export interface Pool {
  address: string
  name: string
  dex: string
  liquidityUsd: number | null
  volume24hUsd: number | null
  priceUsd: number | null
  createdAt: string | null
}

export interface OnchainToken {
  mint: string
  name: string
  symbol: string
  decimals: number | null
  imageUrl: string | null
}

export class CoinGecko {
  private readonly limiter: RateLimiter

  constructor(
    private readonly config: Pick<Config, 'COINGECKO_API_KEY' | 'COINGECKO_BASE_URL' | 'COINGECKO_RPM'>,
    private readonly cache: TtlCache,
    private readonly fetchImpl: FetchLike = fetch,
  ) {
    this.limiter = new RateLimiter(config.COINGECKO_RPM)
  }

  private async get<T>(path: string, schema: z.ZodType<T>, allow404 = false): Promise<T | null> {
    await this.limiter.take()
    const raw = await fetchJson<unknown>(this.fetchImpl, {
      upstream: 'coingecko',
      url: `${this.config.COINGECKO_BASE_URL}${path}`,
      headers: { 'x-cg-pro-api-key': this.config.COINGECKO_API_KEY },
      allowStatus: allow404 ? [404] : undefined,
    })
    if (raw === null) return null
    return schema.parse(raw)
  }

  rwaStocks(): Promise<RwaListItem[]> {
    return this.cache.get('cg:rwas:stocks', TTL.list, async () => {
      return (await this.get('/rwas/list?asset_type=stock', z.array(rwaListItem))) ?? []
    })
  }

  async rwa(id: string): Promise<{ value: RwaDetail; storedAt: number }> {
    const res = await this.cache.wrap(`cg:rwa:${id}`, TTL.metadata, () =>
      this.get(`/rwas/${encodeURIComponent(id)}?tokens=true&tokenized_market_data=true`, rwaDetail, true),
    )
    if (!res.value) throw new NotFoundError(`No CoinGecko RWA with id ${id}`)
    return { value: res.value, storedAt: res.storedAt }
  }

  /** 30-day price series for one token (coin id). Falls back to the RWA aggregate when missing. */
  async tokenChart(coinId: string, rwaId: string): Promise<{ points: Array<[number, number]>; source: 'token' | 'rwa' }> {
    return this.cache.get(`cg:chart:${coinId}:${rwaId}`, TTL.chart, async () => {
      const token = await this.get(
        `/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=30`,
        chartSchema,
        true,
      ).catch(() => null)
      if (token && token.prices.length > 1) return { points: token.prices, source: 'token' as const }
      const rwa = await this.get(`/rwas/${encodeURIComponent(rwaId)}/market_chart?days=30`, rwaChartSchema, true)
      return { points: rwa?.tokenized_prices ?? [], source: 'rwa' as const }
    })
  }

  /** Price, 24h change and pooled liquidity for up to 30 Solana mints in one call. */
  async solanaPrices(mints: string[]): Promise<Map<string, TokenPrice>> {
    const unique = [...new Set(mints)].sort()
    const out = new Map<string, TokenPrice>()
    if (!unique.length) return out
    for (let i = 0; i < unique.length; i += 30) {
      const batch = unique.slice(i, i + 30)
      const res = await this.cache.get(`cg:price:${batch.join(',')}`, TTL.price, () =>
        this.get(
          `/onchain/simple/networks/solana/token_price/${batch.join(',')}?include_24hr_price_change=true&include_total_reserve_in_usd=true`,
          simplePriceSchema,
        ),
      )
      const a = res?.data.attributes
      for (const mint of batch) {
        out.set(mint, {
          mint,
          priceUsd: num(a?.token_prices[mint]),
          change24hPct: num(a?.h24_price_change_percentage?.[mint]),
          liquidityUsd: num(a?.total_reserve_in_usd?.[mint]),
        })
      }
    }
    return out
  }

  async solanaPools(mint: string): Promise<Pool[]> {
    return this.cache.get(`cg:pools:${mint}`, TTL.pools, async () => {
      const res = await this.get(`/onchain/networks/solana/tokens/${mint}/pools`, poolsSchema, true)
      return (res?.data ?? []).map((p) => {
        const isBase = p.relationships.base_token.data.id === `solana_${mint}`
        return {
          address: p.attributes.address,
          name: p.attributes.name,
          dex: p.relationships.dex.data.id,
          liquidityUsd: num(p.attributes.reserve_in_usd),
          volume24hUsd: num(p.attributes.volume_usd?.h24),
          priceUsd: num(isBase ? p.attributes.base_token_price_usd : p.attributes.quote_token_price_usd),
          createdAt: p.attributes.pool_created_at ?? null,
        }
      })
    })
  }

  async solanaToken(mint: string): Promise<OnchainToken | null> {
    return this.cache.get(`cg:token:${mint}`, TTL.metadata, async () => {
      const res = await this.get(`/onchain/networks/solana/tokens/${mint}`, onchainTokenSchema, true)
      if (!res) return null
      const a = res.data.attributes
      return {
        mint: a.address,
        name: a.name,
        symbol: a.symbol,
        decimals: a.decimals ?? null,
        imageUrl: a.image_url && !a.image_url.includes('missing') ? a.image_url : null,
      }
    })
  }
}

function num(v: string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}
