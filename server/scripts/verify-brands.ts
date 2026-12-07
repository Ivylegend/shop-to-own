/**
 * Checks every entry in data/brands.json against live CoinGecko data:
 *   - the rwaId exists in /rwas/list,
 *   - which Solana tokenized versions exist and how much liquidity they have.
 * Prints a table and exits non-zero if any rwaId is unknown to CoinGecko.
 *
 *   npm run verify:brands
 */
import { CoinGecko } from '../src/adapters/coingecko.js'
import { loadConfig } from '../src/config.js'
import { loadBrands } from '../src/domain/brands.js'
import { loadCompanyMarket } from '../src/domain/market.js'
import { TtlCache } from '../src/lib/cache.js'

const config = loadConfig()
const cg = new CoinGecko(config, new TtlCache())
const brands = loadBrands()
const list = new Set((await cg.rwaStocks()).map((r) => r.id))

let unknown = 0
const rows: string[][] = []
const byCompany = new Map<string, string[]>()
for (const b of brands) byCompany.set(b.rwaId ?? `(none) ${b.company}`, [...(byCompany.get(b.rwaId ?? `(none) ${b.company}`) ?? []), b.brand])

for (const [key, names] of byCompany) {
  if (key.startsWith('(none)')) {
    rows.push([names.join(', '), key.slice(7), 'no RWA id', 'NOT TOKENIZED (by design)'])
    continue
  }
  if (!list.has(key)) {
    unknown++
    rows.push([names.join(', '), key, 'UNKNOWN ID', 'fix brands.json'])
    continue
  }
  const { market } = await loadCompanyMarket(cg, key)
  const sol = market.solana.map((v) => `${v.symbol}${v.tradable ? '' : '*'} $${Math.round(v.liquidityUsd ?? 0).toLocaleString('en-US')}`)
  const flag = market.status === 'tradable' ? 'tradable' : market.status === 'illiquid' ? 'ON SOLANA, ILLIQUID' : 'NO SOLANA VERSION'
  rows.push([names.join(', '), key, sol.join(' | ') || '-', flag])
}

const widths = [0, 1, 2, 3].map((i) => Math.min(48, Math.max(...rows.map((r) => r[i]!.length))))
for (const r of rows) console.log(r.map((c, i) => c.slice(0, 48).padEnd(widths[i]!)).join('  '))
console.log('\n* = below the liquidity needed to buy in the app')
const tradable = rows.filter((r) => r[3] === 'tradable').length
console.log(`${rows.length} companies, ${tradable} tradable on Solana, ${unknown} unknown ids`)
process.exit(unknown ? 1 : 0)
