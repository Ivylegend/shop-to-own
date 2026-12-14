import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { Deps } from '../app.js'
import { RPC_ALLOWLIST } from '../adapters/solana-rpc.js'
import { computeCost, fromBaseUnits, LAMPORTS_PER_SOL, PAY_ASSETS, SOL_MINT, toBaseUnits } from '../domain/cost.js'
import { loadCompanyMarket } from '../domain/market.js'
import { BadRequestError, NotFoundError } from '../lib/http.js'
import { knownMints } from './catalog.js'
import { COINGECKO_ATTRIBUTION, envelope, JUPITER_ATTRIBUTION } from './envelope.js'

const address = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'Not a Solana address')

export const MIN_SPEND_USD = 1
export const MAX_SPEND_USD = 250
export const SLIPPAGE_BPS = 100

const tradeInput = z.object({
  rwaId: z.string().regex(/^[a-z0-9-]{2,80}$/),
  mint: address,
  amountUsd: z.coerce.number().min(MIN_SPEND_USD).max(MAX_SPEND_USD),
  pay: z.enum(['USDC', 'SOL', 'SKR']).default('USDC'),
  owner: address.optional(),
})
type TradeInput = z.infer<typeof tradeInput>

async function prepareTrade(deps: Deps, input: TradeInput) {
  const { market } = await loadCompanyMarket(deps.cg, input.rwaId)
  const version = market.solana.find((v) => v.mint === input.mint)
  if (!version) throw new NotFoundError('That token is not a Solana version of this company')
  if (!version.tradable) throw new BadRequestError('This version does not have enough liquidity to buy here')

  const pay = PAY_ASSETS[input.pay]
  const [prices, token, balances] = await Promise.all([
    deps.cg.solanaPrices([...new Set([input.mint, SOL_MINT, pay.mint])]),
    deps.cg.solanaToken(input.mint),
    input.owner ? deps.rpc.tokenBalances(input.owner).catch(() => null) : Promise.resolve(null),
  ])
  const solPrice = prices.get(SOL_MINT)?.priceUsd
  if (!solPrice) throw new BadRequestError('SOL price is unavailable right now. Try again shortly.')
  if (token?.decimals == null) throw new BadRequestError('Token details are unavailable right now. Try again shortly.')
  const tokenPrice = prices.get(input.mint)?.priceUsd ?? version.priceUsd

  const payPrice = input.pay === 'USDC' ? 1 : input.pay === 'SOL' ? solPrice : prices.get(pay.mint)?.priceUsd
  if (!payPrice) throw new BadRequestError(`${pay.symbol} price is unavailable right now. Try again shortly.`)
  const inAmount = toBaseUnits(input.amountUsd / payPrice, pay.decimals)

  const quote = await deps.jupiter.quote({
    inputMint: pay.mint,
    outputMint: input.mint,
    amount: inAmount,
    slippageBps: SLIPPAGE_BPS,
  })
  if (!quote) throw new BadRequestError('No swap route is available for this token right now')

  const needsTokenAccount = balances ? !balances.has(input.mint) : true
  return { market, version, quote, tokenPrice, solPrice, decimals: token.decimals, needsTokenAccount, balances, inAmount }
}

function quoteView(t: Awaited<ReturnType<typeof prepareTrade>>, input: TradeInput, priorityFeeLamports = 0) {
  const cost = computeCost({
    spendUsd: input.amountUsd,
    outAmount: t.quote.outAmount,
    minOutAmount: t.quote.otherAmountThreshold,
    outDecimals: t.decimals,
    priceImpactPct: Number(t.quote.priceImpactPct) * 100,
    tokenPriceUsd: t.tokenPrice,
    solPriceUsd: t.solPrice,
    priorityFeeLamports,
    needsTokenAccount: t.needsTokenAccount,
  })
  return {
    company: t.market.name,
    symbol: t.version.symbol,
    issuerName: t.version.issuerName,
    mint: t.version.mint,
    pay: input.pay,
    payAmount: fromBaseUnits(t.inAmount, PAY_ASSETS[input.pay].decimals),
    slippagePct: SLIPPAGE_BPS / 100,
    route: t.quote.routePlan.map((r) => r.swapInfo.label ?? 'Pool').filter(Boolean),
    tokenPriceUsd: t.tokenPrice,
    solPriceUsd: t.solPrice,
    cost,
  }
}

const sellInput = z.object({
  mint: address,
  owner: address,
  /** Share of the holding to sell, in percent. 100 sells the exact full balance. */
  percent: z.coerce.number().int().min(1).max(100),
  receive: z.enum(['USDC', 'SOL']).default('USDC'),
})
type SellInput = z.infer<typeof sellInput>

/** Builds a sale quote for a tokenized stock the wallet holds. Only tokens of companies this app maps can be sold here. */
async function prepareSell(deps: Deps, input: SellInput) {
  const index = await knownMints(deps)
  const meta = index.get(input.mint)
  if (!meta) throw new NotFoundError('Shop to Own can only sell tokenized stocks it lists')
  const holdings = await deps.rpc.tokenHoldings(input.owner)
  const held = holdings.get(input.mint)
  if (!held || held.raw === 0n) throw new BadRequestError(`This wallet holds no ${meta.symbol}`)
  const amount = input.percent === 100 ? held.raw : (held.raw * BigInt(input.percent)) / 100n
  if (amount === 0n) throw new BadRequestError('That is too small an amount to sell. Choose a larger share.')

  const receive = PAY_ASSETS[input.receive]
  const prices = await deps.cg.solanaPrices([input.mint, SOL_MINT])
  const solPrice = prices.get(SOL_MINT)?.priceUsd
  if (!solPrice) throw new BadRequestError('SOL price is unavailable right now. Try again shortly.')
  const quote = await deps.jupiter.quote({ inputMint: input.mint, outputMint: receive.mint, amount, slippageBps: SLIPPAGE_BPS })
  if (!quote) throw new BadRequestError('No route is available to sell this token right now')

  const company = deps.brands.find((b) => b.rwaId === meta.rwaId)?.company ?? meta.name
  return { meta, company, held, amount, quote, solPrice, tokenPrice: prices.get(input.mint)?.priceUsd ?? null }
}

function sellView(t: Awaited<ReturnType<typeof prepareSell>>, input: SellInput, priorityFeeLamports = 0) {
  const receive = PAY_ASSETS[input.receive]
  const receiveUsdPrice = input.receive === 'USDC' ? 1 : t.solPrice
  const sellTokens = fromBaseUnits(t.amount, t.held.decimals)
  const receiveAmount = fromBaseUnits(t.quote.outAmount, receive.decimals)
  const minReceiveAmount = fromBaseUnits(t.quote.otherAmountThreshold, receive.decimals)
  return {
    company: t.company,
    rwaId: t.meta.rwaId,
    symbol: t.meta.symbol,
    issuerName: t.meta.issuerName,
    mint: input.mint,
    receive: input.receive,
    percent: input.percent,
    holdingTokens: fromBaseUnits(t.held.raw, t.held.decimals),
    sellTokens,
    sellValueUsd: t.tokenPrice === null ? null : sellTokens * t.tokenPrice,
    receiveAmount,
    receiveUsd: receiveAmount * receiveUsdPrice,
    minReceiveAmount,
    minReceiveUsd: minReceiveAmount * receiveUsdPrice,
    priceImpactPct: Number(t.quote.priceImpactPct) * 100,
    networkFeeUsd: ((5_000 + priorityFeeLamports) / LAMPORTS_PER_SOL) * t.solPrice,
    slippagePct: SLIPPAGE_BPS / 100,
    route: t.quote.routePlan.map((r) => r.swapInfo.label ?? 'Pool').filter(Boolean),
  }
}

export async function tradeRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/sell/quote', async (req) => {
    const input = sellInput.parse(req.query)
    const t = await prepareSell(deps, input)
    return envelope(sellView(t, input), [COINGECKO_ATTRIBUTION, JUPITER_ATTRIBUTION])
  })

  /** Builds the real Jupiter swap that sells the token from the owner's wallet, and simulates it on mainnet. Nothing is signed here. */
  app.post('/v1/sell/swap', async (req) => {
    const input = sellInput.parse(req.body)
    const t = await prepareSell(deps, input)
    const swap = await deps.jupiter.swap(t.quote, input.owner)
    const simulation = await deps.rpc.simulate(swap.swapTransaction, input.owner)
    return envelope(
      {
        ...sellView(t, input, swap.prioritizationFeeLamports ?? 0),
        transaction: swap.swapTransaction,
        lastValidBlockHeight: swap.lastValidBlockHeight,
        simulation,
      },
      [COINGECKO_ATTRIBUTION, JUPITER_ATTRIBUTION],
    )
  })

  app.get('/v1/quote', async (req) => {
    const input = tradeInput.parse(req.query)
    const t = await prepareTrade(deps, input)
    return envelope(quoteView(t, input), [COINGECKO_ATTRIBUTION, JUPITER_ATTRIBUTION])
  })

  /**
   * Builds the real Jupiter swap transaction for the owner's wallet and simulates it on mainnet.
   * The server re-quotes rather than trusting a client-sent quote. Nothing is signed here.
   */
  app.post('/v1/swap', async (req) => {
    const input = tradeInput.extend({ owner: address }).parse(req.body)
    const t = await prepareTrade(deps, input)
    const swap = await deps.jupiter.swap(t.quote, input.owner)

    const [simulation, lamportsBefore] = await Promise.all([
      deps.rpc.simulate(swap.swapTransaction, input.owner),
      deps.rpc.getBalance(input.owner).catch(() => null),
    ])
    const solSpentLamports =
      simulation.ok && lamportsBefore !== null && simulation.payerLamportsAfter !== null
        ? lamportsBefore - simulation.payerLamportsAfter
        : null

    const payBalance =
      input.pay === 'SOL'
        ? lamportsBefore !== null
          ? lamportsBefore / LAMPORTS_PER_SOL
          : null
        : (t.balances?.get(PAY_ASSETS[input.pay].mint) ?? (t.balances ? 0 : null))

    return envelope(
      {
        ...quoteView(t, input, swap.prioritizationFeeLamports ?? 0),
        transaction: swap.swapTransaction,
        lastValidBlockHeight: swap.lastValidBlockHeight,
        simulation: {
          ...simulation,
          /** SOL that actually left the wallet in simulation (fees plus any account deposit). */
          solSpent: solSpentLamports === null ? null : solSpentLamports / LAMPORTS_PER_SOL,
        },
        wallet: { payBalance },
      },
      [COINGECKO_ATTRIBUTION, JUPITER_ATTRIBUTION],
    )
  })

  /** Tokenized stocks (from companies we map) held by a wallet, priced live. */
  app.get('/v1/holdings/:owner', async (req) => {
    const { owner } = z.object({ owner: address }).parse(req.params)
    const [balances, index, lamports] = await Promise.all([
      deps.rpc.tokenBalances(owner),
      knownMints(deps),
      deps.rpc.getBalance(owner),
    ])
    const held = [...balances.entries()].filter(([mint, amount]) => amount > 0 && index.has(mint))
    const prices = await deps.cg.solanaPrices([...held.map(([m]) => m), SOL_MINT, PAY_ASSETS.USDC.mint])
    const positions = held.map(([mint, amount]) => {
      const meta = index.get(mint)!
      const price = prices.get(mint)?.priceUsd ?? null
      return { mint, amount, ...meta, priceUsd: price, valueUsd: price === null ? null : amount * price }
    })
    return envelope(
      {
        owner,
        sol: lamports / LAMPORTS_PER_SOL,
        solPriceUsd: prices.get(SOL_MINT)?.priceUsd ?? null,
        usdc: balances.get(PAY_ASSETS.USDC.mint) ?? 0,
        positions: positions.sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0)),
      },
      [COINGECKO_ATTRIBUTION],
    )
  })

  /** Read-only JSON-RPC proxy so the app never needs a private RPC URL or key. */
  app.post('/v1/rpc', async (req, reply) => {
    const body = z
      .object({ jsonrpc: z.literal('2.0'), id: z.union([z.string(), z.number()]), method: z.string(), params: z.array(z.unknown()).optional() })
      .parse(req.body)
    if (!RPC_ALLOWLIST.has(body.method)) {
      return reply.status(403).send({ jsonrpc: '2.0', id: body.id, error: { code: -32601, message: `Method ${body.method} is not allowed` } })
    }
    return deps.rpc.forward(body)
  })
}
