import { describe, expect, it } from 'vitest'
import { normalizeBarcode, validCheckDigit } from './barcode'

describe('normalizeBarcode', () => {
  it('accepts real EAN-13 and pads UPC-A', () => {
    expect(normalizeBarcode('5449000000996')).toBe('5449000000996')
    expect(normalizeBarcode('028400090858')).toBe('0028400090858')
  })
  it('rejects misreads and wrong lengths', () => {
    expect(normalizeBarcode('5449000000997')).toBeNull()
    expect(normalizeBarcode('12345')).toBeNull()
    expect(normalizeBarcode('https://example.com')).toBeNull()
  })
  it('checks the GS1 digit', () => {
    expect(validCheckDigit('3017620422003')).toBe(true)
    expect(validCheckDigit('3017620422004')).toBe(false)
  })
})
