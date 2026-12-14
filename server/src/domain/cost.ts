export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const SOL_MINT = 'So11111111111111111111111111111111111111112'
/** SKR, the Solana Mobile / Seeker ecosystem token (verified on Jupiter). */
export const SKR_MINT = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
export const LAMPORTS_PER_SOL = 1_000_000_000

/** Base fee per signature on Solana. */
export const BASE_FEE_LAMPORTS = 5_000
/**
 * Rent deposit for a new token account. Token-2022 accounts with extensions (as used by xStocks)
 * need a little more than the classic 165-byte account; this is an upper estimate and the exact
 * figure comes from simulation when the wallet is funded. The deposit is refundable when the
 * account is closed.
 */
export const TOKEN_ACCOUNT_RENT_ESTIMATE_LAMPORTS = 2_500_000

export const PAY_ASSETS = {
  USDC: { mint: USDC_MINT, decimals: 6, symbol: 'USDC' },
  SOL: { mint: SOL_MINT, decimals: 9, symbol: 'SOL' },
  SKR: { mint: SKR_MINT, decimals: 6, symbol: 'SKR' },
} as const
export type PayAsset = keyof typeof PAY_ASSETS

/** Converts a decimal amount to integer base units without floating point drift. */
export function toBaseUnits(amount: number, decimals: number): bigint {
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Amount must be a positive number')
  const [whole = '0', frac = ''] = amount.toFixed(decimals).split('.')
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals))
}

export function fromBaseUnits(amount: bigint | string, decimals: number): number {
  const v = typeof amount === 'string' ? BigInt(amount) : amount
  const div = 10n ** BigInt(decimals)
  return Number(v / div) + Number(v % div) / Number(div)
}

export interface CostBreakdown {
  /** What the buyer spends, in USD. */
  spendUsd: number
  /** Market value of what they receive at the current CoinGecko price. */
  receiveValueUsd: number | null
  /** Shares-equivalent the buyer receives (1 token tracks 1 share). */
  receiveTokens: number
  /** Worst case they could receive after slippage. */
  minReceiveTokens: number
  priceImpactPct: number
  /** Effective price paid per token, including price impact and pool fees. */
  effectivePriceUsd: number
  /** Difference between what is paid and the market value received (fees + impact + spread). */
  tradingCostUsd: number | null
  networkFeeUsd: number
  accountSetupUsd: number
  accountSetupNeeded: boolean
  totalUsd: number
}

export function computeCost(input: {
  spendUsd: number
  outAmount: string
  minOutAmount: string
  outDecimals: number
  priceImpactPct: number
  tokenPriceUsd: number | null
  solPriceUsd: number
  priorityFeeLamports: number
  needsTokenAccount: boolean
}): CostBreakdown {
  const receiveTokens = fromBaseUnits(input.outAmount, input.outDecimals)
  const minReceiveTokens = fromBaseUnits(input.minOutAmount, input.outDecimals)
  const receiveValueUsd = input.tokenPriceUsd !== null ? receiveTokens * input.tokenPriceUsd : null
  const networkFeeUsd = ((BASE_FEE_LAMPORTS + input.priorityFeeLamports) / LAMPORTS_PER_SOL) * input.solPriceUsd
  const accountSetupUsd = input.needsTokenAccount
    ? (TOKEN_ACCOUNT_RENT_ESTIMATE_LAMPORTS / LAMPORTS_PER_SOL) * input.solPriceUsd
    : 0
  return {
    spendUsd: round(input.spendUsd, 2),
    receiveValueUsd: receiveValueUsd === null ? null : round(receiveValueUsd, 4),
    receiveTokens,
    minReceiveTokens,
    priceImpactPct: input.priceImpactPct,
    effectivePriceUsd: receiveTokens > 0 ? round(input.spendUsd / receiveTokens, 4) : 0,
    tradingCostUsd: receiveValueUsd === null ? null : round(Math.max(0, input.spendUsd - receiveValueUsd), 4),
    networkFeeUsd: round(networkFeeUsd, 4),
    accountSetupUsd: round(accountSetupUsd, 4),
    accountSetupNeeded: input.needsTokenAccount,
    totalUsd: round(input.spendUsd + networkFeeUsd + accountSetupUsd, 2),
  }
}

function round(n: number, dp: number) {
  const f = 10 ** dp
  return Math.round(n * f) / f
}
