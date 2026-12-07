import { describe, expect, it } from 'vitest'
import { computeCost, fromBaseUnits, toBaseUnits } from '../src/domain/cost.js'
import { buildCompanyMarket, MIN_TRADABLE_LIQUIDITY_USD } from '../src/domain/market.js'

describe('base units', () => {
  it('converts without float drift', () => {
    expect(toBaseUnits(10, 6)).toBe(10_000_000n)
    expect(toBaseUnits(0.1, 6)).toBe(100_000n)
    expect(toBaseUnits(1.23456789, 8)).toBe(123_456_789n)
    expect(toBaseUnits(0.30000000000000004, 6)).toBe(300_000n)
  })
  it('round-trips', () => {
    expect(fromBaseUnits(10_191_240n, 8)).toBeCloseTo(0.1019124, 10)
    expect(fromBaseUnits('5000000', 6)).toBe(5)
  })
  it('rejects negative amounts', () => {
    expect(() => toBaseUnits(-1, 6)).toThrow()
  })
})

describe('computeCost', () => {
  const base = {
    spendUsd: 10,
    outAmount: '10191240', // 0.1019124 tokens at 8 decimals
    minOutAmount: '10089328',
    outDecimals: 8,
    priceImpactPct: 0.16,
    tokenPriceUsd: 98,
    solPriceUsd: 60,
    priorityFeeLamports: 0,
    needsTokenAccount: false,
  }

  it('computes what is received and what it costs', () => {
    const c = computeCost(base)
    expect(c.receiveTokens).toBeCloseTo(0.1019124, 8)
    expect(c.receiveValueUsd).toBeCloseTo(9.9874, 3)
    expect(c.tradingCostUsd).toBeCloseTo(0.0126, 3)
    expect(c.effectivePriceUsd).toBeCloseTo(98.1232, 3)
    expect(c.networkFeeUsd).toBeCloseTo(0.0003, 4) // 5000 lamports at $60
    expect(c.accountSetupUsd).toBe(0)
    expect(c.totalUsd).toBe(10)
  })

  it('adds the token account deposit for a first purchase', () => {
    const c = computeCost({ ...base, needsTokenAccount: true })
    expect(c.accountSetupNeeded).toBe(true)
    expect(c.accountSetupUsd).toBeCloseTo(0.15, 2)
    expect(c.totalUsd).toBeCloseTo(10.15, 2)
  })

  it('handles a missing market price honestly', () => {
    const c = computeCost({ ...base, tokenPriceUsd: null })
    expect(c.receiveValueUsd).toBeNull()
    expect(c.tradingCostUsd).toBeNull()
  })
})

describe('buildCompanyMarket', () => {
  const rwa = {
    id: 'coca-cola',
    symbol: 'ko',
    name: 'Coca-Cola',
    asset_type: 'stock',
    image: { large: 'https://img/ko.png' },
    tokens: [
      { id: 'ko-a', symbol: 'koa', name: 'KO A', platforms: { solana: 'MintA111111111111111111111111111111' }, issuer_details: { id: 'i-a', name: 'Issuer A' } },
      { id: 'ko-b', symbol: 'kob', name: 'KO B', platforms: { solana: 'MintB111111111111111111111111111111' }, issuer_details: null },
      { id: 'ko-eth', symbol: 'koe', name: 'KO E', platforms: { ethereum: '0xabc' }, issuer_details: null },
    ],
    tokenized_market_data: { current_price: 98, price_change_percentage_30d_in_currency: 1.2, last_updated: '2026-12-07T00:00:00Z' },
  }

  it('sorts by liquidity and flags tradable versions', () => {
    const prices = new Map([
      ['MintA111111111111111111111111111111', { mint: 'MintA111111111111111111111111111111', priceUsd: 98, change24hPct: 0, liquidityUsd: 100 }],
      ['MintB111111111111111111111111111111', { mint: 'MintB111111111111111111111111111111', priceUsd: 97.5, change24hPct: 0, liquidityUsd: MIN_TRADABLE_LIQUIDITY_USD * 10 }],
    ])
    const m = buildCompanyMarket(rwa, prices)
    expect(m.status).toBe('tradable')
    expect(m.solana.map((v) => v.symbol)).toEqual(['KOB', 'KOA'])
    expect(m.solana[0]?.tradable).toBe(true)
    expect(m.solana[1]?.tradable).toBe(false)
    expect(m.otherChainVersions).toBe(1)
  })

  it('reports illiquid and not-on-solana states', () => {
    expect(buildCompanyMarket(rwa, new Map()).status).toBe('illiquid')
    expect(buildCompanyMarket({ ...rwa, tokens: [rwa.tokens[2]!] }, new Map()).status).toBe('not-on-solana')
  })
})
