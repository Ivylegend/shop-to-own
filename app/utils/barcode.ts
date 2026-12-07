/**
 * Normalizes a scanned retail barcode to the digits Open Food Facts indexes.
 * Accepts EAN-8, UPC-A (12), EAN-13 and GTIN-14. Returns null for anything else,
 * including codes that fail the GS1 check digit (a misread).
 */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (![8, 12, 13, 14].includes(digits.length)) return null
  if (!validCheckDigit(digits)) return null
  // Open Food Facts stores UPC-A codes as 13 digits with a leading zero.
  return digits.length === 12 ? `0${digits}` : digits
}

export function validCheckDigit(code: string): boolean {
  const digits = code.split('').map(Number)
  const check = digits.pop()!
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check
}
