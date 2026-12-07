import { z } from 'zod'
import { APP_USER_AGENT } from '../config.js'
import { TTL, TtlCache } from '../lib/cache.js'
import { fetchJson, type FetchLike } from '../lib/http.js'

/**
 * Open Food Facts product lookup (keyless). API v2:
 *   GET /api/v2/product/{barcode}?fields=...
 * They ask clients to send a descriptive User-Agent, which we do.
 * Coverage is mostly food and drink; household and beauty products are often missing.
 */

const productSchema = z.object({
  status: z.number(),
  code: z.string().optional(),
  product: z
    .object({
      product_name: z.string().nullish(),
      brands: z.string().nullish(),
      brand_owner: z.string().nullish(),
      image_front_url: z.string().nullish(),
      image_front_small_url: z.string().nullish(),
      quantity: z.string().nullish(),
    })
    .optional(),
})

export interface Product {
  barcode: string
  name: string | null
  brands: string[]
  brandOwner: string | null
  imageUrl: string | null
  quantity: string | null
}

export class OpenFoodFacts {
  constructor(
    private readonly baseUrl: string,
    private readonly cache: TtlCache,
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  async product(barcode: string): Promise<Product | null> {
    return this.cache.get(`off:${barcode}`, TTL.product, async () => {
      const fields = 'code,product_name,brands,brand_owner,image_front_url,image_front_small_url,quantity'
      const raw = await fetchJson<unknown>(this.fetchImpl, {
        upstream: 'openfoodfacts',
        url: `${this.baseUrl}/api/v2/product/${barcode}?fields=${fields}`,
        headers: { 'user-agent': APP_USER_AGENT },
        allowStatus: [404],
        timeoutMs: 10_000,
      })
      if (!raw) return null
      const parsed = productSchema.parse(raw)
      if (parsed.status !== 1 || !parsed.product) return null
      const p = parsed.product
      return {
        barcode: parsed.code ?? barcode,
        name: p.product_name?.trim() || null,
        brands: (p.brands ?? '')
          .split(',')
          .map((b) => b.trim())
          .filter(Boolean),
        brandOwner: p.brand_owner?.trim() || null,
        imageUrl: p.image_front_url || p.image_front_small_url || null,
        quantity: p.quantity?.trim() || null,
      }
    })
  }
}
