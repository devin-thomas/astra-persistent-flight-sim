import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { createHash } from 'node:crypto'
import { Batch } from '../src/engine/signals.ts'
import { category, record, purge, providers } from '../server/signals.ts'
import { migrate, sqlite } from '../server/storage.ts'
import { counters } from '../server/data.ts'

test('privacy: no arbitrary values, authenticated classifications only, purge and separate provider counters', async () => {
  const event = crypto.randomUUID()
  const batch = Batch.parse({
    v: 1,
    event,
    traffic: 'unknown',
    facts: [
      { kind: 'visit', value: 'page' },
      { kind: 'renderer', value: 'webgpu' },
    ],
  })
  for (const shape of [
    { traffic: 'confirmed-nonowner' },
    { coords: [3, 5] },
    { facts: [{ kind: 'error', value: 'message text' }] },
  ])
    assert.throws(() => Batch.parse({ ...batch, ...shape }))
  const list = { ASTRA_VERIFIED_DIGESTS: createHash('sha256').update('verified').digest('hex') }
  assert.equal(category('unknown', 'verified', list), 'confirmed-nonowner')
  assert.equal(category('unknown', 'other', list), 'unknown')
  assert.equal(category('test', 'verified', list), 'test')
  assert.equal(category('owner', 'verified', list), 'owner')
  const db = new DatabaseSync(':memory:'),
    sql = sqlite(db)
  try {
    await migrate(sql)
    const now = Date.now()
    for (const traffic of ['owner', 'test', 'unknown', 'unknown'] as const)
      await record(sql, { ...batch, traffic }, undefined, now)
    counters().atlas.limited++
    counters().atlas.requests++
    await providers(sql)
    await providers(sql)
    const rows = (await sql.query('SELECT * FROM astra_events')).rows
    assert.equal(rows.filter((r) => r.category === 'confirmed-nonowner').length, 0)
    assert.equal(rows.find((r) => r.category === 'unknown' && r.kind === 'visit')?.total, 2)
    assert.equal(rows.find((r) => r.category === 'provider' && r.value === 'limited')?.total, 1)
    assert.ok(!JSON.stringify(rows).includes(event))
    await purge(sql, now + 14 * 86400000)
    assert.equal((await sql.query('SELECT * FROM astra_events')).rows.length, 0)
  } finally {
    db.close()
  }
})
