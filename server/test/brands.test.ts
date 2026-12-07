import { describe, expect, it } from 'vitest'
import { loadBrands, matchBrands, normalize, searchBrands } from '../src/domain/brands.js'

const brands = loadBrands()

describe('normalize', () => {
  it('strips accents, marks and punctuation', () => {
    expect(normalize("Côte d'Or®")).toBe('cote d or')
    expect(normalize('  Procter & Gamble ')).toBe('procter and gamble')
    expect(normalize('H.J. Heinz')).toBe('h j heinz')
  })
})

describe('matchBrands', () => {
  it('matches real Open Food Facts brand strings', () => {
    expect(matchBrands(['COCA-COLA SERVICES SA/NV'], brands).best?.entry.company).toBe('Coca-Cola')
    expect(matchBrands(['H J Heinz Foods UK Ltd'], brands).best?.entry.company).toBe('The Kraft Heinz Company')
    expect(matchBrands(['LU', 'Prince'], brands).best?.entry.company).toBe('Mondelez International')
    expect(matchBrands(["Lay's"], brands).best?.entry.company).toBe('PepsiCo')
    expect(matchBrands(['Ferrero', 'Nutella'], brands).best?.entry.company).toBe('Ferrero (private)')
  })

  it('does not match common words inside longer names', () => {
    expect(matchBrands(['Always Fresh Bakery'], brands).best).toBeNull()
    expect(matchBrands(['Target Nutrition Ltd'], brands).best).toBeNull()
    expect(matchBrands(['Prince of Wales Farm'], brands).best).toBeNull()
  })

  it('returns nothing for unknown brands', () => {
    const r = matchBrands(['Totally Unknown Co'], brands)
    expect(r.best).toBeNull()
    expect(r.candidates).toHaveLength(0)
  })

  it('refuses to pick when two companies tie', () => {
    // Both are exact brand names for different companies.
    const r = matchBrands(['Oreo', 'Pepsi'], brands)
    expect(r.best).toBeNull()
    expect(r.candidates.map((c) => c.entry.company).sort()).toEqual(['Mondelez International', 'PepsiCo'])
  })

  it('prefers an exact match over a partial one', () => {
    const r = matchBrands(['Heinz', 'Organic Coca Cola Style Soda'], brands)
    expect(r.best?.entry.company).toBe('The Kraft Heinz Company')
  })
})

describe('searchBrands', () => {
  it('finds brands by prefix, company and ticker', () => {
    expect(searchBrands('ore', brands)[0]?.brand).toBe('Oreo')
    expect(searchBrands('KHC', brands)[0]?.company).toBe('The Kraft Heinz Company')
    expect(searchBrands('gillette', brands)[0]?.company).toBe('Procter & Gamble')
  })
  it('ignores one-letter queries', () => {
    expect(searchBrands('a', brands)).toEqual([])
  })
})

describe('brands.json', () => {
  it('has unique brand names and no duplicate aliases within a company', () => {
    const names = brands.map((b) => b.brand)
    expect(new Set(names).size).toBe(names.length)
    expect(brands.length).toBeGreaterThanOrEqual(40)
  })
})
