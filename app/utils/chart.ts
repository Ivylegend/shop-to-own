/**
 * Builds an SVG path for a price series. Pure so it can be unit tested.
 * Downsamples long series to roughly one point per 2 px of width.
 */
export function buildLinePath(points: Array<[number, number]>, width: number, height: number, pad = 4) {
  if (points.length < 2 || width <= 0) return { d: '', length: 0, baselineY: height / 2, up: true }
  const step = Math.max(1, Math.floor(points.length / Math.max(2, width / 2)))
  const sampled = points.filter((_, i) => i % step === 0)
  const last = points[points.length - 1]!
  if (sampled[sampled.length - 1] !== last) sampled.push(last)

  const xs = sampled.map((p) => p[0])
  const ys = sampled.map((p) => p[1])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  const spanX = maxX - minX || 1
  const spanY = maxY - minY || 1
  const sx = (x: number) => ((x - minX) / spanX) * width
  const sy = (y: number) => pad + (1 - (y - minY) / spanY) * (height - pad * 2)

  let length = 0
  let d = ''
  sampled.forEach(([x, y], i) => {
    const px = sx(x)
    const py = sy(y)
    if (i === 0) d = `M${px.toFixed(1)},${py.toFixed(1)}`
    else {
      const [x0, y0] = sampled[i - 1]!
      length += Math.hypot(px - sx(x0), py - sy(y0))
      d += ` L${px.toFixed(1)},${py.toFixed(1)}`
    }
  })
  const first = sampled[0]![1]
  return { d, length: Math.ceil(length), baselineY: sy(first), up: last[1] >= first }
}
