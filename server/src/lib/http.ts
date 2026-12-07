export class UpstreamError extends Error {
  constructor(
    readonly upstream: string,
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'UpstreamError'
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NotFoundError'
  }
}

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'BadRequestError'
  }
}

export type FetchLike = typeof fetch

interface JsonRequest {
  upstream: string
  url: string
  headers?: Record<string, string>
  method?: 'GET' | 'POST'
  body?: unknown
  timeoutMs?: number
  /** Status codes that should resolve to `null` instead of throwing. */
  allowStatus?: number[]
  retries?: number
}

/** fetch + JSON with a timeout and a small retry on 429/5xx. Never logs headers (they hold keys). */
export async function fetchJson<T>(fetchImpl: FetchLike, req: JsonRequest): Promise<T | null> {
  const attempts = (req.retries ?? 1) + 1
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 12_000)
    try {
      const res = await fetchImpl(req.url, {
        method: req.method ?? 'GET',
        headers: {
          accept: 'application/json',
          ...(req.body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...req.headers,
        },
        body: req.body !== undefined ? JSON.stringify(req.body) : undefined,
        signal: controller.signal,
      })
      if (req.allowStatus?.includes(res.status)) return null
      if (res.status === 429 || res.status >= 500) {
        lastError = new UpstreamError(req.upstream, res.status, `${req.upstream} responded ${res.status}`)
        await sleep(400 * (attempt + 1))
        continue
      }
      if (!res.ok) throw new UpstreamError(req.upstream, res.status, `${req.upstream} responded ${res.status}`)
      return (await res.json()) as T
    } catch (err) {
      if (err instanceof UpstreamError) throw err
      lastError =
        err instanceof Error && err.name === 'AbortError'
          ? new UpstreamError(req.upstream, 504, `${req.upstream} timed out`)
          : new UpstreamError(req.upstream, 502, `${req.upstream} unreachable`)
      await sleep(300 * (attempt + 1))
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastError
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
