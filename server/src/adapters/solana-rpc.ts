import { z } from 'zod'
import { fetchJson, type FetchLike, UpstreamError } from '../lib/http.js'

export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

/** Methods the app may call through the /v1/rpc proxy. Read-only plus simulation. */
export const RPC_ALLOWLIST = new Set([
  'getBalance',
  'getAccountInfo',
  'getLatestBlockhash',
  'getSignatureStatuses',
  'getTokenAccountsByOwner',
  'getGenesisHash',
  'getVersion',
  'getSlot',
  'getMinimumBalanceForRentExemption',
  'isBlockhashValid',
])

const rpcEnvelope = z.object({
  result: z.unknown().optional(),
  error: z.object({ code: z.number(), message: z.string() }).optional(),
})

export interface Simulation {
  ok: boolean
  error: string | null
  logs: string[]
  unitsConsumed: number | null
  /** Payer lamports after the simulated transaction, when the RPC returned them. */
  payerLamportsAfter: number | null
}

export class SolanaRpc {
  constructor(
    private readonly url: string,
    private readonly fetchImpl: FetchLike = fetch,
  ) {}

  async call<T = unknown>(method: string, params: unknown[]): Promise<T> {
    const raw = await fetchJson<unknown>(this.fetchImpl, {
      upstream: 'solana-rpc',
      url: this.url,
      method: 'POST',
      body: { jsonrpc: '2.0', id: 1, method, params },
    })
    const env = rpcEnvelope.parse(raw)
    if (env.error) throw new UpstreamError('solana-rpc', 502, `RPC ${method} failed: ${env.error.message}`)
    return env.result as T
  }

  /** Forwards a raw JSON-RPC body unchanged (method already checked against the allowlist). */
  async forward(body: unknown): Promise<unknown> {
    return fetchJson<unknown>(this.fetchImpl, {
      upstream: 'solana-rpc',
      url: this.url,
      method: 'POST',
      body,
      retries: 0,
    })
  }

  async getBalance(owner: string): Promise<number> {
    const res = await this.call<{ value: number }>('getBalance', [owner, { commitment: 'confirmed' }])
    return res.value
  }

  /** Exact token holdings keyed by mint (raw base units and decimals), across both SPL token programs. */
  async tokenHoldings(owner: string): Promise<Map<string, { raw: bigint; decimals: number }>> {
    const out = new Map<string, { raw: bigint; decimals: number }>()
    for (const programId of [TOKEN_PROGRAM, TOKEN_2022_PROGRAM]) {
      const res = await this.call<{
        value: Array<{
          account: {
            data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number } } } }
          }
        }>
      }>('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed', commitment: 'confirmed' }])
      for (const acc of res.value) {
        const { mint, tokenAmount } = acc.account.data.parsed.info
        const prev = out.get(mint)
        out.set(mint, { raw: (prev?.raw ?? 0n) + BigInt(tokenAmount.amount), decimals: tokenAmount.decimals })
      }
    }
    return out
  }

  /** Token balances (UI amounts) keyed by mint, across both SPL token programs. */
  async tokenBalances(owner: string): Promise<Map<string, number>> {
    const out = new Map<string, number>()
    for (const [mint, h] of await this.tokenHoldings(owner)) {
      const div = 10n ** BigInt(h.decimals)
      out.set(mint, Number(h.raw / div) + Number(h.raw % div) / Number(div))
    }
    return out
  }

  async simulate(base64Tx: string, payer: string): Promise<Simulation> {
    const res = await this.call<{
      value: {
        err: unknown
        logs: string[] | null
        unitsConsumed?: number
        accounts?: Array<{ lamports: number } | null> | null
      }
    }>('simulateTransaction', [
      base64Tx,
      {
        encoding: 'base64',
        sigVerify: false,
        replaceRecentBlockhash: true,
        commitment: 'confirmed',
        accounts: { encoding: 'base64', addresses: [payer] },
      },
    ])
    const v = res.value
    return {
      ok: v.err === null,
      error: v.err === null ? null : describeSimError(v.err, v.logs ?? []),
      logs: (v.logs ?? []).slice(-12),
      unitsConsumed: v.unitsConsumed ?? null,
      payerLamportsAfter: v.accounts?.[0]?.lamports ?? null,
    }
  }
}

/** Turns a simulation error into a sentence a newcomer can read. */
export function describeSimError(err: unknown, logs: string[]): string {
  const text = `${JSON.stringify(err)} ${logs.join(' ')}`.toLowerCase()
  if (text.includes('insufficient funds') || text.includes('insufficient lamports'))
    return 'The wallet does not hold enough funds for this trade, including the network fee.'
  if (text.includes('accountnotfound') || text.includes('could not find account'))
    return 'The wallet has no balance of the token being spent yet.'
  if (text.includes('slippage') || text.includes('0x1771')) return 'The price moved more than allowed. Try again.'
  if (text.includes('blockhash')) return 'The quote expired. Get a fresh quote and try again.'
  return 'The network would reject this transaction.'
}
