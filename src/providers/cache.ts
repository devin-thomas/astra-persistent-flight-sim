export class ProviderFailure extends Error {
  status: number
  wait: number
  constructor(status: number, wait = 0) {
    super('Provider ' + status)
    this.status = status
    this.wait = wait
  }
}
export function retryDelay(value: string | null, now = Date.now()) {
  if (!value) return 0
  const n = Number(value)
  return Number.isFinite(n) ? Math.max(0, n * 1000) : Math.max(0, (Date.parse(value) || 0) - now)
}
type Item<T> = { data: T; at: number }
export type Entry<T> = Item<T> & { stale: boolean; error: string | null; cached: boolean }
export class Cache<T> {
  entries = new Map<string, Item<T>>()
  pending = new Map<string, Promise<Entry<T>>>()
  cool = new Map<string, { at: number; failures: number; status: number }>()
  counts = { requests: 0, hits: 0, limited: 0, failed: 0 }
  async get(
    key: string,
    ttl: number,
    fetcher: () => Promise<T>,
    now: () => number = Date.now,
  ): Promise<Entry<T>> {
    const known = this.entries.get(key)
    if (known && now() - known.at < ttl) {
      this.counts.hits++
      return { ...known, stale: false, error: null, cached: true }
    }
    const failed = (status: number, wait: number) => {
      if (known) return { ...known, stale: true, error: 'Provider ' + status, cached: true }
      throw new ProviderFailure(status, wait)
    }
    const inFlight = this.pending.get(key)
    if (inFlight) {
      this.counts.hits++
      return inFlight
    }
    const cool = this.cool.get(key)
    if (cool && now() < cool.at) return failed(cool.status, cool.at - now())
    const promise = Promise.resolve().then(async () => {
      this.counts.requests++
      try {
        const data = await fetcher(),
          item = { data, at: now() }
        this.cool.delete(key)
        this.entries.set(key, item)
        return { ...item, stale: false, error: null, cached: false }
      } catch (err) {
        const status = err instanceof ProviderFailure ? err.status : 503,
          failures = (cool?.failures ?? 0) + 1
        const wait = Math.max(
          err instanceof ProviderFailure ? err.wait : 0,
          Math.min(900000, (status === 429 ? 60000 : 5000) * 2 ** (failures - 1)),
        )
        this.counts.failed++
        if (status === 429) this.counts.limited++
        this.cool.set(key, { at: now() + wait, failures, status })
        return failed(status, wait)
      } finally {
        this.pending.delete(key)
      }
    })
    this.pending.set(key, promise)
    return promise
  }
  prune(limit: number) {
    for (const map of [this.entries, this.cool]) while (map.size > limit) map.delete(map.keys().next().value!)
  }
}
