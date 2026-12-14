import { getPrimarySkrDomain, getSkrDomains } from '@solana-mobile/skr-domain'
import { getSeekerGenesisTokens } from '@solana-mobile/skr-genesis-token'
import { address, createSolanaRpc } from '@solana/kit'
import type { TtlCache } from '../lib/cache.js'
import { UpstreamError } from '../lib/http.js'

export interface SkrName {
  /** The name to show, e.g. "alice.skr". */
  name: string
  /** True when the wallet chose it as its primary name; false when it is only a name the wallet holds. */
  primary: boolean
}

/**
 * Seeker-specific reads, using Solana Mobile's own packages:
 * - Seeker Genesis Token (one per Seeker device) held by a wallet
 * - the wallet's .skr name (AllDomains on mainnet)
 * Both exist only on mainnet, which is the only cluster this app uses.
 */
export class Seeker {
  private readonly rpc

  constructor(
    rpcUrl: string,
    private readonly cache: TtlCache,
  ) {
    this.rpc = createSolanaRpc(rpcUrl)
  }

  /** Mint addresses of the Seeker Genesis Tokens the wallet holds. RPC failures throw (never read as "no Seeker"). */
  async genesisTokens(owner: string): Promise<string[]> {
    try {
      const tokens = await getSeekerGenesisTokens(this.rpc, address(owner))
      return tokens.map((t) => t.mint)
    } catch (err) {
      throw new UpstreamError('solana-rpc', 503, `Seeker Genesis Token lookup failed: ${(err as Error).message}`)
    }
  }

  /** The wallet's .skr name for display, or null. Prefers the primary name; cached for an hour. */
  async skrName(owner: string): Promise<SkrName | null> {
    const { value } = await this.cache.wrap(`skr:${owner}`, 60 * 60_000, async (): Promise<SkrName | null> => {
      const wallet = address(owner)
      const primary = await getPrimarySkrDomain(this.rpc, wallet)
      if (primary) return { name: withTld(primary), primary: true }
      // getSkrDomains needs getProgramAccounts, which some RPC providers refuse. A refusal is not a reason to fail.
      const owned = await getSkrDomains(this.rpc, wallet).catch(() => [])
      return owned[0] ? { name: withTld(owned[0]), primary: false } : null
    })
    return value
  }
}

function withTld(name: string) {
  return name.endsWith('.skr') ? name : `${name}.skr`
}
