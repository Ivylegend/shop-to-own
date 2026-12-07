import { describe, expect, it } from 'vitest'
import { changeOverSeries, freshness, monogram, pct, shareAmount, shortAddress, usd, usdCompact } from './format'

describe('money formatting', () => {
  it('formats dollars', () => {
    expect(usd(98.0421)).toBe('$98.04')
    expect(usd(1234.5)).toBe('$1,235')
    expect(usd(0.0003, { precise: true })).toBe('$0.0003')
    expect(usd(null)).toBe('Not available')
    expect(usd(-2.5)).toBe('-$2.50')
  })
  it('compacts large figures', () => {
    expect(usdCompact(114_603)).toBe('$114.6k')
    expect(usdCompact(4_000_481)).toBe('$4.0M')
    expect(usdCompact(9_639)).toBe('$9,639')
  })
  it('formats percentages and shares', () => {
    expect(pct(0.162, { signed: true })).toBe('+0.16%')
    expect(pct(-1.5)).toBe('-1.50%')
    expect(shareAmount(0.1019124)).toBe('0.1019 of a share')
    expect(shareAmount(2)).toBe('2 shares')
  })
})

describe('helpers', () => {
  it('shortens addresses', () => {
    expect(shortAddress('XsaBXg8dU5cPM6ehmVctMkVqoiRG2ZjMo1cyBJ3AykQ')).toBe('XsaB…AykQ')
  })
  it('builds monograms without generic words', () => {
    expect(monogram('The Kraft Heinz Company')).toBe('KH')
    expect(monogram('Nestlé')).toBe('NE')
    expect(monogram('')).toBe('?')
  })
  it('describes freshness', () => {
    const now = Date.parse('2026-12-07T12:00:00Z')
    expect(freshness('2026-12-07T11:57:00Z', now)).toBe('Updated 3 min ago')
    expect(freshness(null, now)).toBe('Update time not available')
  })
  it('computes change across a series', () => {
    expect(
      changeOverSeries([
        [1, 100],
        [2, 110],
      ]),
    ).toBeCloseTo(10)
    expect(changeOverSeries([[1, 100]])).toBeNull()
  })
})
