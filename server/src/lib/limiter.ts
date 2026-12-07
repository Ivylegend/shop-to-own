/**
 * Token-bucket limiter for outgoing upstream calls. `take()` resolves when a token is available,
 * so bursts queue instead of failing.
 */
export class RateLimiter {
  private tokens: number
  private last: number
  private queue: Array<() => void> = []
  private timer: NodeJS.Timeout | null = null

  constructor(
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
  ) {
    this.tokens = Math.max(1, Math.floor(perMinute / 6)) // allow a 10-second burst
    this.last = now()
  }

  take(): Promise<void> {
    return new Promise((resolve) => {
      this.queue.push(resolve)
      this.drain()
    })
  }

  private capacity() {
    return Math.max(1, Math.floor(this.perMinute / 6))
  }

  private refill() {
    const t = this.now()
    const elapsed = t - this.last
    this.last = t
    this.tokens = Math.min(this.capacity(), this.tokens + (elapsed * this.perMinute) / 60_000)
  }

  private drain() {
    this.refill()
    while (this.queue.length && this.tokens >= 1) {
      this.tokens -= 1
      this.queue.shift()?.()
    }
    if (this.queue.length && !this.timer) {
      const wait = Math.ceil(((1 - this.tokens) * 60_000) / this.perMinute)
      this.timer = setTimeout(() => {
        this.timer = null
        this.drain()
      }, wait)
    }
  }
}
