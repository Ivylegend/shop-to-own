import { AppConfig } from '@/constants/app-config'
import type {
  AssetResult,
  CompanyResult,
  Envelope,
  Holdings,
  Identity,
  PayAsset,
  ReceiveAsset,
  SellQuote,
  SellSwap,
  VerifyResult,
  Quote,
  ScanResult,
  SearchResult,
  SwapResult,
  Alternative,
} from './types'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly kind: 'offline' | 'timeout' | 'not-found' | 'bad-request' | 'upstream' | 'server',
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown; timeoutMs?: number }) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 20_000)
  let res: Response
  try {
    res = await fetch(`${AppConfig.apiUrl}${path}`, {
      method: init?.method ?? 'GET',
      headers: { accept: 'application/json', ...(init?.body ? { 'content-type': 'application/json' } : {}) },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    })
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError'
    throw new ApiError(
      aborted
        ? 'The request took too long. Check your connection and try again.'
        : 'No connection. Check your internet and try again.',
      0,
      aborted ? 'timeout' : 'offline',
    )
  } finally {
    clearTimeout(timer)
  }

  let body: { message?: string } & Partial<Envelope<T>>
  try {
    body = await res.json()
  } catch {
    throw new ApiError('The server sent an unreadable response.', res.status, 'server')
  }
  if (!res.ok) {
    const kind =
      res.status === 404 ? 'not-found' : res.status === 400 ? 'bad-request' : res.status === 502 ? 'upstream' : 'server'
    throw new ApiError(body.message ?? 'Something went wrong. Try again.', res.status, kind)
  }
  return body as Envelope<T>
}

const enc = encodeURIComponent

export const api = {
  scan: (barcode: string) => request<ScanResult>(`/v1/scan/barcode/${enc(barcode)}`),
  search: (q: string) => request<SearchResult>(`/v1/search?q=${enc(q)}`),
  company: (rwaId: string) => request<CompanyResult>(`/v1/company/${enc(rwaId)}`),
  alternatives: (sector?: string | null) =>
    request<{ alternatives: Alternative[] }>(`/v1/alternatives${sector ? `?sector=${enc(sector)}` : ''}`),
  asset: (rwaId: string, mint: string) => request<AssetResult>(`/v1/asset/${enc(rwaId)}/${enc(mint)}`),
  quote: (p: { rwaId: string; mint: string; amountUsd: number; pay: PayAsset; owner?: string }) =>
    request<Quote>(
      `/v1/quote?rwaId=${enc(p.rwaId)}&mint=${enc(p.mint)}&amountUsd=${p.amountUsd}&pay=${p.pay}${p.owner ? `&owner=${enc(p.owner)}` : ''}`,
    ),
  swap: (p: { rwaId: string; mint: string; amountUsd: number; pay: PayAsset; owner: string }) =>
    request<SwapResult>('/v1/swap', { method: 'POST', body: p, timeoutMs: 30_000 }),
  challenge: (owner: string) =>
    request<{ nonce: string; message: string; expiresInSeconds: number }>('/v1/auth/challenge', {
      method: 'POST',
      body: { owner },
    }),
  verify: (p: { owner: string; nonce: string; signature: string }) =>
    request<VerifyResult>('/v1/auth/verify', {
      method: 'POST',
      body: p,
    }),
  holdings: (owner: string) => request<Holdings>(`/v1/holdings/${enc(owner)}`),
  identity: (owner: string) => request<Identity>(`/v1/identity/${enc(owner)}`),
  sellQuote: (p: { mint: string; owner: string; percent: number; receive: ReceiveAsset }) =>
    request<SellQuote>(`/v1/sell/quote?mint=${enc(p.mint)}&owner=${enc(p.owner)}&percent=${p.percent}&receive=${p.receive}`),
  sellSwap: (p: { mint: string; owner: string; percent: number; receive: ReceiveAsset }) =>
    request<SellSwap>('/v1/sell/swap', { method: 'POST', body: p, timeoutMs: 30_000 }),
  signatureStatus: async (signature: string) => {
    const res = await fetch(`${AppConfig.apiUrl}/v1/rpc`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSignatureStatuses',
        params: [[signature], { searchTransactionHistory: true }],
      }),
    })
    const json = (await res.json()) as {
      result?: { value: ({ confirmationStatus: string | null; err: unknown } | null)[] }
    }
    return json.result?.value[0] ?? null
  },
}
