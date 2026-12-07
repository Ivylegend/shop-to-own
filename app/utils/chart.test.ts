import { describe, expect, it } from 'vitest'
import { buildLinePath } from './chart'

describe('buildLinePath', () => {
  it('returns an empty path for too few points', () => {
    expect(buildLinePath([[1, 1]], 100, 50).d).toBe('')
  })
  it('scales points into the box and reports direction', () => {
    const r = buildLinePath(
      [
        [0, 10],
        [1, 20],
        [2, 15],
      ],
      100,
      50,
      0,
    )
    expect(r.d.startsWith('M0.0,50.0')).toBe(true)
    expect(r.d).toContain('L100.0,25.0')
    expect(r.up).toBe(true)
    expect(r.length).toBeGreaterThan(100)
  })
  it('detects a falling series', () => {
    expect(
      buildLinePath(
        [
          [0, 20],
          [1, 10],
        ],
        100,
        50,
      ).up,
    ).toBe(false)
  })
})
