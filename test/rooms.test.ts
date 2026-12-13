import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { room } from '../server/rooms.ts'
import { migrate, sqlite, Problem } from '../server/storage.ts'
import { Snapshot, interpolate, newer, LEASE_MS, SESSION_MS } from '../src/engine/session.ts'
import { original } from '../src/engine/game.ts'
import { dream } from '../src/engine/world.ts'

const owner = { uid: 'pilot-one', session: 'a' },
  other = { uid: 'pilot-two', session: 'b' }
const denied = (status: number) => (e: unknown) => e instanceof Problem && e.status === status
async function fixture() {
  const db = new DatabaseSync(':memory:'),
    sql = sqlite(db)
  await migrate(sql)
  let t = 1860357600000
  const host = crypto.randomUUID(),
    guest = crypto.randomUUID()
  const x = Snapshot.parse(
    await room(sql, owner, { action: 'create', client: host, alias: 'Host', setup: original }, t),
  )
  const code = x.room
  const call = async (who: typeof owner, client: string, body: object) =>
    Snapshot.parse(await room(sql, who, { room: code, client, ...body }, t))
  const h = (body: object) => call(owner, host, body),
    g = (body: object) => call(other, guest, body)
  const y = await g({ action: 'join', alias: 'Observer' }),
    sync = { action: 'sync' }
  const transfer = (
    seq: number,
    role: string,
    seconds = 300,
    craft = x.grant.craft,
    world = false,
    member = y.me,
  ) => h({ action: 'grant', seq, role, craft, world, seconds, member })
  const action = (s: Snapshot, command: object, seq = s.next) => ({
    action: 'do',
    seq,
    grant: s.grant.id,
    command,
  })
  return {
    db,
    sql,
    x,
    y,
    h,
    g,
    host,
    guest,
    sync,
    transfer,
    call,
    action,
    elapsed: (ms: number) => {
      t += ms
    },
    now: () => t,
  }
}
test('shared physics: converge, interpolate, single active pilot, permission boundaries, reconnect', async () => {
  const { db, x, y, h, g, call, host, sync, action, transfer, elapsed } = await fixture()
  try {
    assert.equal(y.grant.role, 'spectator')
    assert.ok(!JSON.stringify(y).includes(owner.uid))
    await assert.rejects(call(other, host, sync), denied(403))
    const controls = { type: 'controls', value: { roll: 0.4 } }
    await assert.rejects(g(action(y, controls)), denied(403))
    await assert.rejects(g({ action: 'revoke', seq: 1, member: x.me }), denied(403))
    const renamed = await call(owner, crypto.randomUUID(), { action: 'join', alias: 'Host' })
    assert.equal(renamed.grant.role, 'spectator')
    const a = await h(action(x, controls))
    elapsed(500)
    const b = await g(sync),
      c = await h(sync)
    assert.deepEqual(b.aircraft, c.aircraft)
    assert.equal(b.aircraft[0].state.tick, 60)
    assert.ok(b.aircraft[0].state.bank > 0)
    assert.equal(newer(b, a), false)
    assert.ok(interpolate(a.aircraft[0], b.aircraft[0], 0.5).bank < b.aircraft[0].state.bank)
    const handoff = await transfer(2, 'pilot')
    assert.equal(handoff.grant.role, 'spectator')
    await assert.rejects(h(action(handoff, controls)), denied(403))
    const fly = await g(sync)
    await assert.rejects(g(action(fly, controls, fly.next + 1)), denied(409))
    const first = await g(action(fly, controls))
    await assert.rejects(g(action(fly, controls)), denied(409))
    const revoked = await h({ action: 'revoke', seq: 3, member: y.me })
    assert.equal(revoked.aircraft[0].state.paused, true)
    await assert.rejects(g(action(first, controls)), denied(403))
    await transfer(4, 'pilot', 300, 'new')
    const fleet = await g(sync)
    assert.equal(fleet.aircraft.length, 2)
    assert.equal(fleet.aircraft[1].owner, y.me)
    await assert.rejects(g(action(first, controls)), denied(403))
    await g(action(fleet, controls))
    elapsed(LEASE_MS + 1)
    await assert.rejects(g(sync), denied(410))
    const rejoined = await g({ action: 'join', alias: 'Observer' })
    assert.equal(rejoined.grant.role, 'spectator')
    assert.equal(rejoined.aircraft[1].state.paused, true)
    await assert.rejects(g(action(rejoined, controls)), denied(403))
  } finally {
    db.close()
  }
})
test('limited companion roles, concurrent command collision, agent scope, expiry and closure', async () => {
  const { db, x, y, h, g, sql, host, guest, sync, action, transfer, elapsed, now } = await fixture()
  try {
    await transfer(1, 'copilot')
    let s = await g(sync)
    await assert.rejects(g(action(s, { type: 'controls', value: { throttle: 1 } })), denied(403))
    const same = action(s, { type: 'controls', value: { trim: 0.17 } })
    const results = await Promise.allSettled([g(same), g(same)])
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
    assert.equal((await h(sync)).aircraft[0].state.controls.trim, 0.17)
    await transfer(2, 'director')
    s = await g(sync)
    await assert.rejects(g(action(s, { type: 'reset' })), denied(403))
    await g(action(s, { type: 'camera', mode: 'orbit' }))
    assert.equal((await h(sync)).aircraft[0].camera.mode, 'orbit')
    await transfer(3, 'operator')
    s = await g(sync)
    await g(action(s, { type: 'experiment', id: 'living', enabled: true, value: 0.45 }))
    assert.equal((await h(sync)).aircraft[0].composition[0].value, 0.45)
    await transfer(4, 'agent', 3)
    s = await g(sync)
    await assert.rejects(g(action(s, { type: 'world', world: dream })), denied(403))
    await assert.rejects(g(action(s, { type: 'replay', operation: 'play' })), denied(409))
    const another = Snapshot.parse(
      await room(sql, owner, { action: 'create', client: host, alias: 'Other', setup: original }, now()),
    )
    await assert.rejects(
      room(sql, other, { room: another.room, client: guest, ...action(s, { type: 'reset' }) }, now()),
      denied(403),
    )
    await transfer(5, 'agent', 3, x.grant.craft, true)
    s = await g(sync)
    const moved = await g(action(s, { type: 'world', world: dream }))
    assert.equal(moved.aircraft[0].setup.world.kind, 'dream')
    elapsed(1000)
    const tape = await g(action(moved, { type: 'replay', operation: 'read' }))
    assert.equal(tape.replay?.duration, 120)
    const receipt = await g(action(tape, { type: 'capture' }))
    const id = receipt.requested!
    assert.equal((await h(sync)).capture?.id, id)
    await assert.rejects(
      h({ action: 'frame', seq: 6, request: id, image: 'data:image/png;base64,AAAA' }),
      denied(422),
    )
    elapsed(2200)
    await assert.rejects(g(action(receipt, { type: 'telemetry' })), denied(403))
    const after = await h(sync)
    assert.ok(after.audit.some((a) => a.event === 'expired'))
    assert.ok(!after.capture)
    assert.equal(after.aircraft[0].state.tick, 360)
    await assert.rejects(g({ action: 'image', grant: receipt.grant.id, request: id }), denied(403))
    await assert.rejects(g({ action: 'close', confirm: true, seq: receipt.next }), denied(403))
    const close = await room(
      sql,
      owner,
      { action: 'close', room: x.room, client: host, seq: 6, confirm: true },
      now(),
    )
    assert.deepEqual(close, { closed: true })
    await assert.rejects(g(sync), denied(404))
    elapsed(SESSION_MS + 1)
    await assert.rejects(
      room(sql, owner, { action: 'sync', client: host, room: another.room }, now()),
      denied(404),
    )
  } finally {
    db.close()
  }
})
