import { createHash } from 'node:crypto'
import { Batch, type Traffic } from '../src/engine/signals.ts'
import type { SQL } from './storage.ts'
import { counters } from './data.ts'
import type { z } from 'zod'

const date = (now: number) => new Date(now).toISOString().slice(0, 10)
export function category(hint: z.infer<typeof Traffic>, uid?: string, env: NodeJS.ProcessEnv = process.env) {
  if (hint === 'test' || env.ASTRA_FIXTURES === '1') return 'test'
  if (hint === 'owner') return 'owner'
  const key = uid ? createHash('sha256').update(uid).digest('hex') : ''
  if (key && env.ASTRA_OWNER_DIGESTS?.split(',').includes(key)) return 'owner'
  // No public field or unverified email can self-certify demand.
  if (key && env.ASTRA_VERIFIED_DIGESTS?.split(',').includes(key)) return 'confirmed-nonowner'
  return 'unknown'
}
export async function purge(db: SQL, now = Date.now()) {
  await db.query('DELETE FROM astra_events WHERE day < $1', [date(now - 13 * 86400000)])
  await db.query('DELETE FROM astra_rooms WHERE updated < $1', [now - 7200000])
}
export async function count(db: SQL, group: string, kind: string, value: string, n = 1, now = Date.now()) {
  await db.query(
    'INSERT INTO astra_events(day,category,kind,value,total) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(day,category,kind,value) DO UPDATE SET total=astra_events.total+excluded.total',
    [date(now), group, kind, value, n],
  )
}
let lastPurge = 0
export async function record(db: SQL, batch: z.infer<typeof Batch>, uid?: string, now = Date.now()) {
  const categoryName = category(batch.traffic, uid)
  const buckets = new Map<string, number>()
  for (const { kind, value } of batch.facts) {
    const key = kind + '.' + value
    buckets.set(key, 1 + (buckets.get(key) ?? 0))
  }
  for (const [key, n] of buckets) {
    const [kind, value] = key.split('.')
    await count(db, categoryName, kind, value, n, now)
  }
  if (now - lastPurge >= 3600000) {
    await purge(db, now)
    lastPurge = now
  }
}
// Count warm-cache deltas, not coordinates or URLs. Swap counters before async
// calls so concurrent requests cannot both report the same deltas.
export function providerDeltas() {
  const out: { kind: string; value: string; n: number }[] = []
  for (const [kind, stats] of Object.entries(counters())) {
    for (const value of ['requests', 'hits', 'limited', 'failed'] as const) {
      const n = stats[value]
      if (n > 0) {
        out.push({ kind, value, n })
        stats[value] = 0
      }
    }
  }
  return out
}
export async function providers(db: SQL) {
  for (const { kind, value, n } of providerDeltas()) await count(db, 'provider', kind, value, n)
}
