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
  pay: z.enum(['USDC', 'SOL']).default('USDC'),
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
    deps.cg.solanaPrices([input.mint, SOL_MINT]),
    deps.cg.solanaToken(input.mint),
    input.owner ? deps.rpc.tokenBalances(input.owner).catch(() => null) : Promise.resolve(null),
  ])
  const solPrice = prices.get(SOL_MINT)?.priceUsd
  if (!solPrice) throw new BadRequestError('SOL price is unavailable right now. Try again shortly.')
  if (token?.decimals == null) throw new BadRequestError('Token details are unavailable right now. Try again shortly.')
  const tokenPrice = prices.get(input.mint)?.priceUsd ?? version.priceUsd

  const inAmount =
    input.pay === 'USDC' ? toBaseUnits(input.amountUsd, pay.decimals) : toBaseUnits(input.amountUsd / solPrice, pay.decimals)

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

export async function tradeRoutes(app: FastifyInstance, deps: Deps) {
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
        : (t.balances?.get(PAY_ASSETS.USDC.mint) ?? (t.balances ? 0 : null))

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
