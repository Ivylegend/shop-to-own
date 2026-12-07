/** Money and number formatting. Plain functions so they are easy to unit test. */

export function usd(value: number | null | undefined, opts: { precise?: boolean } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not available'
  const abs = Math.abs(value)
  const digits = opts.precise ? (abs < 1 ? 4 : 2) : abs >= 1000 ? 0 : 2
  const s = abs.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return `${value < 0 ? '-' : ''}$${s}`
}

/** Short form for large amounts: $114.6k, $4.0M. */
export function usdCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not available'
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `$${(value / 1_000).toFixed(1)}k`
  return usd(value)
}

export function pct(value: number | null | undefined, opts: { signed?: boolean; digits?: number } = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not available'
  const d = opts.digits ?? 2
  const sign = opts.signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(d)}%`
}

/** Fraction of a share in plain words: 0.1019 of a share. */
export function shareAmount(tokens: number): string {
  if (!Number.isFinite(tokens)) return 'Not available'
  if (tokens >= 1) return `${tokens.toLocaleString('en-US', { maximumFractionDigits: 4 })} shares`
  return `${tokens.toLocaleString('en-US', { maximumFractionDigits: 4 })} of a share`
}

export function shortAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 1) return address
  return `${address.slice(0, chars)}…${address.slice(-chars)}`
}

/** "Updated 3 minutes ago" style, with an absolute time fallback. */
export function freshness(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return 'Update time not available'
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return 'Update time not available'
  const mins = Math.round((now - t) / 60_000)
  if (mins < 1) return 'Updated just now'
  if (mins < 60) return `Updated ${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `Updated ${hours} h ago`
  return `Updated ${new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

export function dateLabel(iso: string | null | undefined): string {
  if (!iso) return 'an unknown date'
  const t = Date.parse(iso)
  return Number.isFinite(t)
    ? new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'an unknown date'
}

/** Two-letter monogram for image placeholders: "Kraft Heinz" -> "KH". */
export function monogram(name: string): string {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !['the', 'and', 'of', 'inc', 'company', 'co'].includes(w.toLowerCase()))
  if (!words.length) return '?'
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (words[0]![0]! + words[1]![0]!).toUpperCase()
}

export function changeOverSeries(points: Array<[number, number]>): number | null {
  if (points.length < 2) return null
  const first = points[0]![1]
  const last = points[points.length - 1]![1]
  if (!first) return null
  return ((last - first) / first) * 100
}
