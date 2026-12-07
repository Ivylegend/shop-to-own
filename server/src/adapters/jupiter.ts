import { z } from 'zod'
import { fetchJson, type FetchLike, UpstreamError } from '../lib/http.js'

/**
 * Jupiter Swap API v1 (verified live against https://lite-api.jup.ag/swap/v1, keyless):
 *   GET  /quote?inputMint&outputMint&amount&slippageBps
 *   POST /swap { quoteResponse, userPublicKey, dynamicComputeUnitLimit }
 * Set JUPITER_BASE_URL=https://api.jup.ag/swap/v1 and JUPITER_API_KEY to use the keyed tier.
 */

export const quoteSchema = z
  .object({
    inputMint: z.string(),
    inAmount: z.string(),
    outputMint: z.string(),
    outAmount: z.string(),
    otherAmountThreshold: z.string(),
    swapMode: z.string(),
    slippageBps: z.number(),
    priceImpactPct: z.string(),
    routePlan: z.array(
      z.object({
        percent: z.number().nullish(),
        swapInfo: z.object({ label: z.string().nullish(), ammKey: z.string() }).passthrough(),
      }),
    ),
    platformFee: z.unknown().nullish(),
  })
  .passthrough()
export type JupiterQuote = z.infer<typeof quoteSchema>

const swapSchema = z.object({
  swapTransaction: z.string(),
  lastValidBlockHeight: z.number(),
  prioritizationFeeLamports: z.number().nullish(),
  computeUnitLimit: z.number().nullish(),
  simulationError: z.unknown().nullish(),
})
export type JupiterSwap = z.infer<typeof swapSchema>

export class Jupiter {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string | undefined,
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  private headers() {
    return this.apiKey ? { 'x-api-key': this.apiKey } : undefined
  }

  async quote(params: { inputMint: string; outputMint: string; amount: bigint; slippageBps: number }) {
    const qs = new URLSearchParams({
      inputMint: params.inputMint,
      outputMint: params.outputMint,
      amount: params.amount.toString(),
      slippageBps: String(params.slippageBps),
      restrictIntermediateTokens: 'true',
    })
    try {
      const raw = await fetchJson<unknown>(this.fetchImpl, {
        upstream: 'jupiter',
        url: `${this.baseUrl}/quote?${qs}`,
        headers: this.headers(),
      })
      return quoteSchema.parse(raw)
    } catch (err) {
      // Jupiter answers 400 when no route exists (for example, no liquidity for this mint).
      if (err instanceof UpstreamError && err.status === 400) return null
      throw err
    }
  }

  async swap(quoteResponse: JupiterQuote, userPublicKey: string): Promise<JupiterSwap> {
    const raw = await fetchJson<unknown>(this.fetchImpl, {
      upstream: 'jupiter',
      url: `${this.baseUrl}/swap`,
      method: 'POST',
      headers: this.headers(),
      body: {
        quoteResponse,
        userPublicKey,
        dynamicComputeUnitLimit: true,
        prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 200_000, priorityLevel: 'medium' } },
      },
      retries: 0,
    })
    return swapSchema.parse(raw)
  }
}
