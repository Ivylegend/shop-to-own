/** Response types for the Shop to Own API (/server). Kept in step with server/src/routes. */

export interface Attribution {
  text: string
  url: string
}

export interface Envelope<T> {
  data: T
  attribution: Attribution[]
  fetchedAt: string
}

export interface BrandRef {
  brand: string
  company: string
  ticker: string | null
  rwaId: string | null
  sector: string
}

export interface BrandMatch extends BrandRef {
  matchedAlias: string
  matchedText: string
  confidence: 'exact' | 'strong' | 'partial'
}

export interface Product {
  barcode: string
  name: string | null
  brands: string[]
  brandOwner: string | null
  imageUrl: string | null
  quantity: string | null
}

export interface ScanResult {
  barcode: string
  product: Product | null
  match: BrandMatch | null
  candidates: BrandMatch[]
}

export interface SearchResult {
  query: string
  brands: BrandRef[]
  companies: { rwaId: string; name: string; ticker: string }[]
}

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
  tokenizedPriceUsd: number | null
  tokenizedChange30dPct: number | null
  solana: TokenizedVersion[]
  otherChainVersions: number
  status: 'tradable' | 'illiquid' | 'not-on-solana'
  dataUpdatedAt: string | null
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

export interface CompanyResult {
  market: CompanyMarket
  sector: string | null
  alternatives: Alternative[]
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

export interface Ownership {
  name: string
  termsUrl: string | null
  summary: string
  restriction: string
  commonPoints: string[]
}

export interface AssetResult {
  company: { rwaId: string; name: string; ticker: string; imageUrl: string | null }
  version: TokenizedVersion
  token: { decimals: number | null; imageUrl: string | null }
  chart: { source: 'token' | 'rwa'; points: [number, number][] }
  pools: Pool[]
  tokenizedAverageUsd: number | null
  otherSolanaVersions: { symbol: string; issuerName: string | null; priceUsd: number | null }[]
  ownership: Ownership
}

export type PayAsset = 'USDC' | 'SOL' | 'SKR'

export interface Cost {
  spendUsd: number
  receiveValueUsd: number | null
  receiveTokens: number
  minReceiveTokens: number
  priceImpactPct: number
  effectivePriceUsd: number
  tradingCostUsd: number | null
  networkFeeUsd: number
  accountSetupUsd: number
  accountSetupNeeded: boolean
  totalUsd: number
}

export interface Quote {
  company: string
  symbol: string
  issuerName: string | null
  mint: string
  pay: PayAsset
  payAmount: number
  slippagePct: number
  route: string[]
  tokenPriceUsd: number | null
  solPriceUsd: number
  cost: Cost
}

export interface Simulation {
  ok: boolean
  error: string | null
  logs: string[]
  unitsConsumed: number | null
  payerLamportsAfter: number | null
  solSpent: number | null
}

export interface SwapResult extends Quote {
  transaction: string
  lastValidBlockHeight: number
  simulation: Simulation
  wallet: { payBalance: number | null }
}

export interface Position {
  mint: string
  amount: number
  rwaId: string
  coinId: string
  symbol: string
  name: string
  issuerName: string | null
  priceUsd: number | null
  valueUsd: number | null
}

export interface Holdings {
  owner: string
  sol: number
  solPriceUsd: number | null
  usdc: number
  positions: Position[]
}

export type ReceiveAsset = 'USDC' | 'SOL'

export interface SellQuote {
  company: string
  rwaId: string
  symbol: string
  issuerName: string | null
  mint: string
  receive: ReceiveAsset
  percent: number
  holdingTokens: number
  sellTokens: number
  sellValueUsd: number | null
  receiveAmount: number
  receiveUsd: number
  minReceiveAmount: number
  minReceiveUsd: number
  priceImpactPct: number
  networkFeeUsd: number
  slippagePct: number
  route: string[]
}

export interface SellSwap extends SellQuote {
  transaction: string
  lastValidBlockHeight: number
  simulation: Omit<Simulation, 'solSpent'>
}

export interface Identity {
  owner: string
  skr: { name: string; primary: boolean } | null
}

export interface VerifyResult {
  verified: boolean
  reason?: string
  verifiedAt?: string
  /** null when the Genesis Token lookup could not run; never read that as "not a Seeker". */
  seeker?: { genesisToken: boolean; devices: number } | null
}
