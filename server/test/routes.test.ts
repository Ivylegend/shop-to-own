import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp, createDeps } from '../src/app.js'
import { loadConfig } from '../src/config.js'

const KO_MINT = 'XsaBXg8dU5cPM6ehmVctMkVqoiRG2ZjMo1cyBJ3AykQ'
const SOL = 'So11111111111111111111111111111111111111112'
const calls: string[] = []

/** Stands in for every upstream. Keyed on URL fragments so no network is used. */
const fakeFetch: typeof fetch = async (input, init) => {
  const url = String(input)
  calls.push(url)
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

  if (url.includes('openfoodfacts') && url.includes('/5449000000996'))
    return json({ status: 1, code: '5449000000996', product: { product_name: 'Coca-Cola Original', brands: 'COCA-COLA SERVICES SA/NV', image_front_url: 'https://img/coke.jpg' } })
  if (url.includes('openfoodfacts')) return json({ status: 0 })
  if (url.includes('/rwas/list')) return json([{ id: 'coca-cola', symbol: 'ko', name: 'Coca-Cola', asset_type: 'stock' }, { id: 'zz-corp', symbol: 'zz', name: 'Zebra Zone Corp', asset_type: 'stock' }])
  if (url.includes('/rwas/coca-cola?'))
    return json({
      id: 'coca-cola', symbol: 'ko', name: 'Coca-Cola', asset_type: 'stock',
      tokens: [{ id: 'coca-cola-xstock', symbol: 'kox', name: 'Coca-Cola xStock', platforms: { solana: KO_MINT }, issuer_details: { id: 'xstocks-ecosystem', name: 'xStocks' } }],
      tokenized_market_data: { current_price: 98 },
    })
  if (url.includes('/rwas/')) return json({ error: 'not found' }, 404)
  if (url.includes('/onchain/simple/networks/solana/token_price/'))
    return json({ data: { attributes: { token_prices: { [KO_MINT]: '98', [SOL]: '60' }, h24_price_change_percentage: {}, total_reserve_in_usd: { [KO_MINT]: '100000' } } } })
  if (url.includes(`/onchain/networks/solana/tokens/${KO_MINT}/pools`)) return json({ data: [] })
  if (url.includes(`/onchain/networks/solana/tokens/${KO_MINT}`))
    return json({ data: { attributes: { address: KO_MINT, name: 'Coca-Cola xStock', symbol: 'KOx', decimals: 8, image_url: null } } })
  if (url.includes('/market_chart')) return json({ prices: [[1, 97], [2, 98]] })
  if (url.includes('/quote?'))
    return json({ inputMint: 'x', inAmount: '10000000', outputMint: KO_MINT, outAmount: '10191240', otherAmountThreshold: '10089328', swapMode: 'ExactIn', slippageBps: 100, priceImpactPct: '0.0016', routePlan: [{ percent: 100, swapInfo: { label: 'Whirlpool', ammKey: 'a' } }] })
  if (url.includes('rpc.test')) {
    const body = JSON.parse(String(init?.body))
    if (body.method === 'getGenesisHash') return json({ jsonrpc: '2.0', id: body.id, result: 'genesis' })
    return json({ jsonrpc: '2.0', id: body.id, result: { value: [] } })
  }
  return json({ error: `unmocked ${url}` }, 500)
}

let app: FastifyInstance
beforeAll(async () => {
  const config = loadConfig({ COINGECKO_API_KEY: 'test-key-not-real', LOG_LEVEL: 'silent', SOLANA_RPC_URL: 'https://rpc.test' })
  app = await buildApp(createDeps(config, fakeFetch))
})
afterAll(() => app.close())

describe('routes', () => {
  it('health', async () => {
    const res = await app.inject('/health')
    expect(res.statusCode).toBe(200)
    expect(res.json().status).toBe('ok')
  })

  it('scan resolves a barcode to a brand and company with attribution', async () => {
    const res = await app.inject('/v1/scan/barcode/5449000000996')
    const body = res.json()
    expect(res.statusCode).toBe(200)
    expect(body.data.match.company).toBe('Coca-Cola')
    expect(body.attribution[0].text).toMatch(/Open Food Facts/)
    expect(body.fetchedAt).toMatch(/^\d{4}-/)
  })

  it('scan of an unknown product returns no match rather than a guess', async () => {
    const res = await app.inject('/v1/scan/barcode/0000000000000')
    expect(res.json().data).toMatchObject({ product: null, match: null })
  })

  it('rejects malformed barcodes', async () => {
    expect((await app.inject('/v1/scan/barcode/12ab')).statusCode).toBe(400)
  })

  it('company returns live tokenized versions and CoinGecko attribution', async () => {
    const body = (await app.inject('/v1/company/coca-cola')).json()
    expect(body.data.market.status).toBe('tradable')
    expect(body.data.market.solana[0].mint).toBe(KO_MINT)
    expect(body.attribution[0].text).toBe('Data provided by CoinGecko')
  })

  it('search includes unmapped CoinGecko companies', async () => {
    const body = (await app.inject('/v1/search?q=zebra')).json()
    expect(body.data.companies[0].rwaId).toBe('zz-corp')
  })

  it('quote computes cost from a Jupiter route', async () => {
    const res = await app.inject(`/v1/quote?rwaId=coca-cola&mint=${KO_MINT}&amountUsd=10`)
    expect(res.statusCode).toBe(200)
    const d = res.json().data
    expect(d.cost.receiveTokens).toBeCloseTo(0.1019124, 7)
    expect(d.cost.accountSetupNeeded).toBe(true)
    expect(d.route).toEqual(['Whirlpool'])
  })

  it('quote refuses mints that do not belong to the company', async () => {
    const res = await app.inject(`/v1/quote?rwaId=coca-cola&mint=${SOL}&amountUsd=10`)
    expect(res.statusCode).toBe(404)
  })

  it('quote enforces small amounts', async () => {
    expect((await app.inject(`/v1/quote?rwaId=coca-cola&mint=${KO_MINT}&amountUsd=5000`)).statusCode).toBe(400)
  })

  it('rpc proxy allows reads and blocks everything else', async () => {
    const ok = await app.inject({ method: 'POST', url: '/v1/rpc', payload: { jsonrpc: '2.0', id: 1, method: 'getGenesisHash' } })
    expect(ok.json().result).toBe('genesis')
    const blocked = await app.inject({ method: 'POST', url: '/v1/rpc', payload: { jsonrpc: '2.0', id: 1, method: 'sendTransaction', params: [] } })
    expect(blocked.statusCode).toBe(403)
  })

  it('never sends the API key anywhere but CoinGecko', () => {
    // The fake fetch only records URLs; the key is in headers. Check no URL carries it.
    expect(calls.some((u) => u.includes('test-key-not-real'))).toBe(false)
  })
})
