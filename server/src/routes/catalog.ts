import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { Deps } from '../app.js'
import { matchBrands, searchBrands, type BrandEntry, type BrandMatch } from '../domain/brands.js'
import { findAlternatives, loadCompanyMarket, solanaTokens } from '../domain/market.js'
import { NotFoundError } from '../lib/http.js'
import { COINGECKO_ATTRIBUTION, envelope, GECKOTERMINAL_ATTRIBUTION, OFF_ATTRIBUTION } from './envelope.js'

const rwaIdSchema = z.string().regex(/^[a-z0-9-]{2,80}$/)
const mintSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
const sectorSchema = z.string().regex(/^[a-z-]{2,40}$/)

export function brandView(entry: BrandEntry) {
  return {
    brand: entry.brand,
    company: entry.company,
    ticker: entry.ticker,
    rwaId: entry.rwaId,
    sector: entry.sector,
  }
}

function matchView(m: BrandMatch) {
  return { ...brandView(m.entry), matchedAlias: m.alias, matchedText: m.matchedText, confidence: m.confidence }
}

export async function catalogRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/scan/barcode/:code', async (req) => {
    const { code } = z.object({ code: z.string().regex(/^\d{8,14}$/, 'Barcode must be 8 to 14 digits') }).parse(req.params)
    const product = await deps.off.product(code)
    if (!product) {
      return envelope({ barcode: code, product: null, match: null, candidates: [] }, [OFF_ATTRIBUTION])
    }
    const texts = [...product.brands, ...(product.brandOwner ? [product.brandOwner] : [])]
    const result = matchBrands(texts, deps.brands)
    return envelope(
      {
        barcode: code,
        product,
        match: result.best ? matchView(result.best) : null,
        candidates: result.candidates.slice(0, 4).map(matchView),
      },
      [OFF_ATTRIBUTION],
    )
  })

  app.get('/v1/search', async (req) => {
    const { q } = z.object({ q: z.string().trim().min(2).max(60) }).parse(req.query)
    const brands = searchBrands(q, deps.brands).map(brandView)
    // Also search every tokenized stock CoinGecko lists, so users can find companies we have not mapped.
    const list = await deps.cg.rwaStocks()
    const needle = q.toLowerCase()
    const mapped = new Set(deps.brands.map((b) => b.rwaId).filter(Boolean))
    const companies = list
      .filter((r) => !mapped.has(r.id))
      .filter((r) => r.name.toLowerCase().includes(needle) || r.symbol.toLowerCase() === needle)
      .slice(0, 6)
      .map((r) => ({ rwaId: r.id, name: r.name, ticker: r.symbol.toUpperCase() }))
    return envelope({ query: q, brands, companies }, [COINGECKO_ATTRIBUTION])
  })

  /** Tokenized versions of one company, live from CoinGecko, with alternatives when none is tradable. */
  app.get('/v1/company/:rwaId', async (req) => {
    const { rwaId } = z.object({ rwaId: rwaIdSchema }).parse(req.params)
    const { market, storedAt } = await loadCompanyMarket(deps.cg, rwaId)
    const brand = deps.brands.find((b) => b.rwaId === rwaId) ?? null
    const alternatives =
      market.status === 'tradable' ? [] : await findAlternatives(deps.cg, deps.brands, brand?.sector ?? null, rwaId)
    return envelope(
      { market: brand ? { ...market, name: brand.company } : market, sector: brand?.sector ?? null, alternatives },
      [COINGECKO_ATTRIBUTION],
      storedAt,
    )
  })

  /** For companies with no tokenized listing at all (private companies, unlisted on CoinGecko). */
  app.get('/v1/alternatives', async (req) => {
    const { sector } = z.object({ sector: sectorSchema.optional() }).parse(req.query)
    const alternatives = await findAlternatives(deps.cg, deps.brands, sector ?? null, null)
    return envelope({ alternatives }, [COINGECKO_ATTRIBUTION])
  })

  /** Detail for one Solana tokenized version: chart, pools, ownership explainer. */
  app.get('/v1/asset/:rwaId/:mint', async (req) => {
    const { rwaId, mint } = z.object({ rwaId: rwaIdSchema, mint: mintSchema }).parse(req.params)
    const { market, storedAt } = await loadCompanyMarket(deps.cg, rwaId)
    const version = market.solana.find((v) => v.mint === mint)
    if (!version) throw new NotFoundError('That token is not a Solana version of this company')
    const [chart, pools, token] = await Promise.all([
      deps.cg.tokenChart(version.coinId, rwaId),
      deps.cg.solanaPools(mint),
      deps.cg.solanaToken(mint),
    ])
    const otherSolanaPrices = market.solana.filter((v) => v.mint !== mint && v.tradable && v.priceUsd)
    return envelope(
      {
        company: { rwaId: market.rwaId, name: deps.brands.find((b) => b.rwaId === rwaId)?.company ?? market.name, ticker: market.ticker, imageUrl: market.imageUrl },
        version,
        token: { decimals: token?.decimals ?? null, imageUrl: token?.imageUrl ?? null },
        chart: { source: chart.source, points: chart.points },
        pools: pools.slice(0, 5),
        tokenizedAverageUsd: market.tokenizedPriceUsd,
        otherSolanaVersions: otherSolanaPrices.map((v) => ({ symbol: v.symbol, issuerName: v.issuerName, priceUsd: v.priceUsd })),
        ownership: deps.ownership(version.issuerId, version.issuerName),
      },
      [COINGECKO_ATTRIBUTION, GECKOTERMINAL_ATTRIBUTION],
      storedAt,
    )
  })
}

/** Index of every Solana tokenized mint for the companies in brands.json, rebuilt every 10 minutes. */
export async function knownMints(deps: Deps) {
  return deps.cache.get('index:mints', 10 * 60_000, async () => {
    const index = new Map<string, { rwaId: string; coinId: string; symbol: string; name: string; issuerName: string | null }>()
    const ids = [...new Set(deps.brands.map((b) => b.rwaId).filter((x): x is string => !!x))]
    for (const id of ids) {
      try {
        const { value } = await deps.cg.rwa(id)
        for (const { token, mint } of solanaTokens(value)) {
          index.set(mint, { rwaId: id, coinId: token.id, symbol: token.symbol.toUpperCase(), name: token.name, issuerName: token.issuer_details?.name ?? null })
        }
      } catch {
        // Skip ids CoinGecko no longer lists; verify:brands reports them.
      }
    }
    return index
  })
}
