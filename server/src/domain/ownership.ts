import { readFileSync } from 'node:fs'
import { z } from 'zod'

const issuer = z.object({
  name: z.string(),
  termsUrl: z.string().nullable(),
  summary: z.string(),
  restriction: z.string(),
})
const file = z.object({ issuers: z.record(z.string(), issuer), commonPoints: z.array(z.string()) })
export type Ownership = z.infer<typeof issuer> & { commonPoints: string[] }

export function loadOwnership(path = new URL('../../data/issuers.json', import.meta.url)) {
  const data = file.parse(JSON.parse(readFileSync(path, 'utf8')))
  return (issuerId: string | null, issuerName: string | null): Ownership => {
    const known = issuerId ? data.issuers[issuerId] : undefined
    const fallback = data.issuers.default
    if (!fallback) throw new Error('issuers.json needs a default entry')
    const base = known ?? { ...fallback, name: issuerName ?? fallback.name }
    return { ...base, commonPoints: data.commonPoints }
  }
}
