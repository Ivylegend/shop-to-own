import { readFileSync } from 'node:fs'
import { z } from 'zod'

export const brandEntry = z.object({
  brand: z.string(),
  aliases: z.array(z.string()),
  company: z.string(),
  ticker: z.string().nullable(),
  rwaId: z.string().nullable(),
  sector: z.string(),
})
export type BrandEntry = z.infer<typeof brandEntry>

const brandsFile = z.object({ brands: z.array(brandEntry) })

export function loadBrands(path = new URL('../../data/brands.json', import.meta.url)): BrandEntry[] {
  return brandsFile.parse(JSON.parse(readFileSync(path, 'utf8'))).brands
}

/** Lowercase, strip accents and punctuation, collapse whitespace. "Côte d'Or®" -> "cote d or". */
export function normalize(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[®™©]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Aliases that are ordinary words. They only match when a brand string is exactly that word,
 * never as part of a longer name ("Always Fresh" must not become Procter & Gamble).
 */
const EXACT_ONLY = new Set(
  ['always', 'glad', 'echo', 'ring', 'nest', 'target', 'scott', 'meta', 'silk', 'prince', 'monster', 'kirkland', 'extra gum', 'core hydration', 'apple', 'mars', 'jordan', 'surface', 'windows', 'pixel', 'depend', 'poise', 'equate', 'favorite day', 'reign', 'milo', 'lu', 'tuc', 'daim', 'ritz', 'halls', 'dove', 'axe', 'lynx', 'dawn', 'fairy', 'crest', 'tide', 'ariel', 'kraft', 'spam', 'echo', 'kindle', 'nike', 'sony', 'meta quest'].map(
    normalize,
  ),
)

export type MatchConfidence = 'exact' | 'strong' | 'partial'

export interface BrandMatch {
  entry: BrandEntry
  alias: string
  matchedText: string
  confidence: MatchConfidence
}

export interface MatchResult {
  /** Set only when exactly one company is the best candidate. */
  best: BrandMatch | null
  /** All distinct companies that matched, best first. More than one means the user must choose. */
  candidates: BrandMatch[]
}

const RANK: Record<MatchConfidence, number> = { exact: 3, strong: 2, partial: 1 }

function containsWords(haystack: string, needle: string) {
  return ` ${haystack} `.includes(` ${needle} `)
}

/**
 * Matches free-text brand strings (as written on a product or typed by a user) to brand entries.
 * Wrong matches are worse than no match, so:
 *  - short or common-word aliases need an exact match,
 *  - other aliases must appear as whole words,
 *  - if two different companies tie for best, nothing is auto-selected.
 */
export function matchBrands(texts: string[], brands: BrandEntry[]): MatchResult {
  const inputs = texts.map((raw) => ({ raw: raw.trim(), norm: normalize(raw) })).filter((t) => t.norm.length >= 2)
  const byCompany = new Map<string, BrandMatch>()

  for (const entry of brands) {
    const aliases = [entry.brand, ...entry.aliases]
    for (const rawAlias of aliases) {
      const alias = normalize(rawAlias)
      if (!alias) continue
      for (const { raw, norm: input } of inputs) {
        let confidence: MatchConfidence | null = null
        if (input === alias) confidence = 'exact'
        else if (!EXACT_ONLY.has(alias) && alias.length >= 4 && containsWords(input, alias)) {
          confidence = input.startsWith(`${alias} `) ? 'strong' : 'partial'
        }
        if (!confidence) continue
        const prev = byCompany.get(entry.company)
        const better =
          !prev ||
          RANK[confidence] > RANK[prev.confidence] ||
          (RANK[confidence] === RANK[prev.confidence] && alias.length > normalize(prev.alias).length)
        if (better) byCompany.set(entry.company, { entry, alias: rawAlias, matchedText: raw, confidence })
      }
    }
  }

  const candidates = [...byCompany.values()].sort(
    (a, b) => RANK[b.confidence] - RANK[a.confidence] || normalize(b.alias).length - normalize(a.alias).length,
  )
  const [first, second] = candidates
  const tie = first && second && RANK[first.confidence] === RANK[second.confidence]
  return { best: first && !tie ? first : null, candidates }
}

/** Search brand entries by a typed query (prefix or whole-word match on brand, alias, company, ticker). */
export function searchBrands(query: string, brands: BrandEntry[], limit = 8): BrandEntry[] {
  const q = normalize(query)
  if (q.length < 2) return []
  const scored: Array<{ entry: BrandEntry; score: number }> = []
  for (const entry of brands) {
    // The brand's own name, company and ticker outrank aliases ("ore" finds Oreo before Ore-Ida).
    const primary = [entry.brand, entry.company, entry.ticker ?? ''].map(normalize)
    const fields = [...primary, ...entry.aliases.map(normalize)]
    let score = 0
    fields.forEach((f, i) => {
      if (!f) return
      const bonus = i < primary.length ? 0.5 : 0
      if (f === q) score = Math.max(score, 3 + bonus)
      else if (f.startsWith(q)) score = Math.max(score, 2 + bonus)
      else if (q.length >= 3 && containsWords(f, q)) score = Math.max(score, 1 + bonus)
    })
    if (score) scored.push({ entry, score })
  }
  const seen = new Set<string>()
  return scored
    .sort((a, b) => b.score - a.score || a.entry.brand.localeCompare(b.entry.brand))
    .map((s) => s.entry)
    .filter((e) => (seen.has(e.brand) ? false : (seen.add(e.brand), true)))
    .slice(0, limit)
}
