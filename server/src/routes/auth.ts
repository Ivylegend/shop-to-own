import { createPublicKey, randomBytes, verify } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { Deps } from '../app.js'
import { z } from 'zod'
import { BadRequestError } from '../lib/http.js'
import { envelope } from './envelope.js'

const address = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'Not a Solana address')
const CHALLENGE_TTL_MS = 5 * 60_000
/** DER prefix that turns a raw 32-byte Ed25519 public key into an SPKI key Node can verify with. */
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function base58Decode(s: string): Uint8Array {
  let n = 0n
  for (const ch of s) {
    const i = ALPHABET.indexOf(ch)
    if (i < 0) throw new BadRequestError('Invalid base58')
    n = n * 58n + BigInt(i)
  }
  const bytes: number[] = []
  while (n > 0n) {
    bytes.unshift(Number(n % 256n))
    n /= 256n
  }
  for (const ch of s) {
    if (ch !== '1') break
    bytes.unshift(0)
  }
  return Uint8Array.from(bytes)
}

export function challengeMessage(owner: string, nonce: string, issuedAt: string) {
  return [
    'Shop to Own wants you to confirm you own this wallet.',
    '',
    `Wallet: ${owner}`,
    `Nonce: ${nonce}`,
    `Issued: ${issuedAt}`,
    '',
    'Signing this message is free. It does not send a transaction or move any funds.',
  ].join('\n')
}

export function verifyEd25519(owner: string, message: Uint8Array, signature: Uint8Array): boolean {
  const pub = base58Decode(owner)
  if (pub.length !== 32 || signature.length !== 64) return false
  const key = createPublicKey({ key: Buffer.concat([ED25519_SPKI_PREFIX, Buffer.from(pub)]), format: 'der', type: 'spki' })
  return verify(null, Buffer.from(message), key, Buffer.from(signature))
}

/**
 * Proof of wallet ownership: the server issues a one-time message, the wallet signs it through
 * Mobile Wallet Adapter, and the server checks the Ed25519 signature against the address.
 */
export async function authRoutes(app: FastifyInstance, deps: Deps) {
  const challenges = new Map<string, { owner: string; message: string; expiresAt: number }>()

  const sweep = () => {
    const now = Date.now()
    for (const [k, v] of challenges) if (v.expiresAt < now) challenges.delete(k)
  }

  app.post('/v1/auth/challenge', async (req) => {
    const { owner } = z.object({ owner: address }).parse(req.body)
    sweep()
    if (challenges.size > 10_000) throw new BadRequestError('Too many pending challenges, try again shortly')
    const nonce = randomBytes(16).toString('hex')
    const message = challengeMessage(owner, nonce, new Date().toISOString())
    challenges.set(nonce, { owner, message, expiresAt: Date.now() + CHALLENGE_TTL_MS })
    return envelope({ nonce, message, expiresInSeconds: CHALLENGE_TTL_MS / 1000 }, [])
  })

  app.post('/v1/auth/verify', async (req) => {
    const body = z
      .object({ owner: address, nonce: z.string().regex(/^[0-9a-f]{32}$/), signature: z.string().min(80).max(100) })
      .parse(req.body)
    const challenge = challenges.get(body.nonce)
    challenges.delete(body.nonce) // one attempt per challenge
    if (!challenge || challenge.expiresAt < Date.now() || challenge.owner !== body.owner) {
      return envelope({ verified: false, reason: 'The challenge expired or does not match this wallet. Try again.' }, [])
    }
    const verified = verifyEd25519(body.owner, new TextEncoder().encode(challenge.message), Buffer.from(body.signature, 'base64'))
    if (!verified) return envelope({ verified: false, reason: 'The signature does not match this wallet.' }, [])

    // The signature was just checked against this address, so the Seeker Genesis Token lookup is bound to it.
    // A failed lookup is reported as unknown (null), never as "not a Seeker".
    const genesisTokens = await deps.seeker.genesisTokens(body.owner).catch(() => null)
    return envelope(
      {
        verified: true,
        owner: body.owner,
        verifiedAt: new Date().toISOString(),
        seeker: genesisTokens === null ? null : { genesisToken: genesisTokens.length > 0, devices: genesisTokens.length },
      },
      [],
    )
  })
}

/** The wallet's .skr name, for display beside its address. */
export async function identityRoutes(app: FastifyInstance, deps: Deps) {
  app.get('/v1/identity/:owner', async (req) => {
    const { owner } = z.object({ owner: address }).parse(req.params)
    const skr = await deps.seeker.skrName(owner)
    return envelope({ owner, skr }, [])
  })
}
