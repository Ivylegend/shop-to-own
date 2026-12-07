interface Entry<T> {
  value: T
  expiresAt: number
  storedAt: number
}

/**
 * Small in-memory TTL cache with request de-duplication: concurrent callers asking for the same
 * key while a fetch is in flight share one promise instead of each hitting the upstream.
 */
export class TtlCache {
  private store = new Map<string, Entry<unknown>>()
  private inflight = new Map<string, Promise<unknown>>()

  constructor(
    private readonly maxEntries = 2000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Returns the cached value and when it was stored, fetching it when missing or expired. */
  async wrap<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<{ value: T; storedAt: number }> {
    const hit = this.store.get(key) as Entry<T> | undefined
    if (hit && hit.expiresAt > this.now()) return { value: hit.value, storedAt: hit.storedAt }

    const pending = this.inflight.get(key) as Promise<T> | undefined
    if (pending) {
      const value = await pending
      return { value, storedAt: this.store.get(key)?.storedAt ?? this.now() }
    }

    const promise = fetcher()
    this.inflight.set(key, promise)
    try {
      const value = await promise
      const storedAt = this.now()
      this.set(key, { value, expiresAt: storedAt + ttlMs, storedAt })
      return { value, storedAt }
    } finally {
      this.inflight.delete(key)
    }
  }

  async get<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> {
    return (await this.wrap(key, ttlMs, fetcher)).value
  }

  get size() {
    return this.store.size
  }

  private set(key: string, entry: Entry<unknown>) {
    if (this.store.size >= this.maxEntries) {
      // Drop the oldest insertion; Map preserves insertion order.
      const oldest = this.store.keys().next().value
      if (oldest !== undefined) this.store.delete(oldest)
    }
    this.store.delete(key)
    this.store.set(key, entry)
  }
}

export const TTL = {
  price: 60_000,
  pools: 60_000,
  chart: 5 * 60_000,
  list: 10 * 60_000,
  metadata: 10 * 60_000,
  product: 24 * 60 * 60_000,
} as const
