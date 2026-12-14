import { generateKeyPairSync, sign } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import Fastify from 'fastify'
import { authRoutes, base58Decode, verifyEd25519 } from '../src/routes/auth.js'

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function base58Encode(bytes: Uint8Array) {
  let n = BigInt('0x' + (Buffer.from(bytes).toString('hex') || '0'))
  let out = ''
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out
    n /= 58n
  }
  for (const b of bytes) {
    if (b !== 0) break
    out = '1' + out
  }
  return out
}

function wallet() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const raw = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32)
  return { address: base58Encode(raw), privateKey }
}

describe('ed25519 wallet proof', () => {
  it('decodes base58 addresses to 32 bytes', () => {
    expect(base58Decode('So11111111111111111111111111111111111111112')).toHaveLength(32)
  })

  it('verifies a real signature and rejects a forged one', () => {
    const w = wallet()
    const msg = new TextEncoder().encode('hello')
    const sig = sign(null, Buffer.from(msg), w.privateKey)
    expect(verifyEd25519(w.address, msg, sig)).toBe(true)
    expect(verifyEd25519(w.address, new TextEncoder().encode('hellO'), sig)).toBe(false)
    expect(verifyEd25519(wallet().address, msg, sig)).toBe(false)
  })

  it('runs the challenge flow once per nonce', async () => {
    const app = Fastify()
    const seekerCalls: string[] = []
    const deps = { seeker: { genesisTokens: async (o: string) => (seekerCalls.push(o), ['SgtMint1111111111111111111111111111111111111']) } }
    await authRoutes(app, deps as never)
    const w = wallet()
    const ch = (await app.inject({ method: 'POST', url: '/v1/auth/challenge', payload: { owner: w.address } })).json().data
    expect(ch.message).toContain(w.address)
    const signature = sign(null, Buffer.from(ch.message), w.privateKey).toString('base64')
    const ok = (await app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { owner: w.address, nonce: ch.nonce, signature } })).json()
    expect(ok.data.verified).toBe(true)
    // The Genesis Token is looked up for the address whose signature was just verified, and only after it was.
    expect(seekerCalls).toEqual([w.address])
    expect(ok.data.seeker).toEqual({ genesisToken: true, devices: 1 })
    const replay = (await app.inject({ method: 'POST', url: '/v1/auth/verify', payload: { owner: w.address, nonce: ch.nonce, signature } })).json()
    expect(replay.data.verified).toBe(false)
    await app.close()
  })
})
