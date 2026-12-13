// One HTTP contract for compiled loopback and the opt-in, same-project preview probe.
// Never include response bodies, user IDs, room IDs, headers or cookies in errors.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Flight, original } from '../src/engine/game.ts'
import { Tape, FlightSession } from '../src/engine/archive.ts'
import { Stream } from '../src/providers/terrain.ts'
import { fixture } from '../src/providers/sources.ts'
import { tracking } from '../src/experiments/director.ts'
import { automatic } from '../src/engine/quality.ts'
import { defaults } from '../src/engine/input.ts'
import { person } from './client.mjs'

function sample() {
  const stream = new Stream()
  stream.choose('synthetic', original.world.center)
  const f = new Flight(original, stream.sample),
    t = new Tape(f, stream)
  const weather = { east: 0, north: 0, turbulence: 0, thermal: 0 }
  for (let i = 0; i < 90; i++) {
    t.record(f.state, f.state.controls, weather)
    f.advance(f.state.controls, weather)
  }
  return FlightSession.parse({
    v: 2,
    id: randomUUID(),
    ownership: 'local',
    revision: 1,
    savedAt: Date.now(),
    name: 'Recorded circuit',
    config: { v: 1, setup: f.setup, mode: 'synthetic', pattern: 0, composition: [] },
    settings: { v: 1, bindings: defaults, touch: false, reduced: false, quality: automatic },
    state: f.state,
    replay: t.data,
    observations: fixture('synthetic', 1773),
    camera: tracking,
    lens: 'chase',
    pose: { elevation: 0, azimuth: 0, distance: 22, fov: 42 },
    trackStart: 0,
    progress: [],
    run: { index: 0, start: 0, result: null, visited: [] },
  })
}

export const synthetic = () => [person(), person()]
export async function checkFlight(request, origin, identities, report) {
  let checks = 0
  const secure = origin.startsWith('https://')
  function user() {
    const jar = new Map()
    return async (op, body, expected = 200) => {
      const headers = { origin }
      if (body) headers['content-type'] = 'application/json'
      if (jar.size) headers.cookie = [...jar].map(([key, value]) => key + '=' + value).join('; ')
      const r = await request('/api/flight?op=' + op, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      })
      report('http', ++checks, r.status)
      assert.equal(r.status, expected, 'unexpected status on request ' + checks)
      for (const entry of r.headers.getSetCookie()) {
        const [name, value] = entry.split(';')[0].split('=')
        if (!/^(?:__Secure-)?astra\./.test(name)) continue
        assert.ok(/;\s*HttpOnly/i.test(entry))
        if (secure) assert.ok(name.startsWith('__Secure-') && /;\s*Secure/i.test(entry))
        if (value) jar.set(name, value)
        else jar.delete(name)
      }
      const data = await r.json()
      assert.ok(!data.token && !data.password)
      return data
    }
  }
  const a = user(),
    b = user(),
    guest = user()
  const schema = await guest('schema')
  assert.ok(schema.commands.includes('advance') && schema.examples.hop.length > 1 && schema.envelope)
  assert.equal((await a('me', {})).signedIn, false)
  await guest('library', { action: 'list' }, 401)
  await a('auth', { action: 'register', ...identities[0] })
  await b('auth', { action: 'register', ...identities[1] })
  assert.equal((await a('me', {})).signedIn, true)
  await a('auth', { action: 'logout' })
  await a('library', { action: 'list' }, 401)
  await a('auth', { action: 'login', ...identities[0] })
  assert.deepEqual((await b('library', { action: 'list' })).objects, [])
  report('sign-in and partition')
  const data = sample()
  const { id } = await a('library', { action: 'create', data })
  await b('library', { action: 'read', id }, 404)
  const update = { action: 'update', id, revision: 1, data: { ...data, name: 'Second version' } }
  assert.equal((await a('library', update)).revision, 2)
  await a('library', update, 409)
  assert.equal((await a('library', { action: 'read', id })).data.name, 'Second version')
  const { objectId } = await a('library', {
    action: 'publish',
    kind: 'world',
    id,
    revision: 2,
    confirm: true,
  })
  assert.ok(/^[a-f0-9-]{36}$/.test(objectId))
  const read = 'share&id=' + objectId
  assert.equal((await guest(read)).content.kind, 'world')
  await b('library', { action: 'revoke', id: objectId, confirm: true }, 404)
  await a('library', { action: 'revoke', id: objectId, confirm: true })
  await guest(read, undefined, 404)
  await a('library', { action: 'delete', id, revision: 2, confirm: true })
  report('private saves, conflicts and revocation')
  const client = randomUUID(),
    peer = randomUUID()
  let host = await a('room', { action: 'create', client, alias: 'Cloud', setup: original })
  const room = host.room
  const remote = (body) => b('room', { client: peer, room, ...body })
  let pilot = await remote({ action: 'join', alias: 'Companion' })
  assert.equal(pilot.grant.role, 'spectator')
  host = await a('room', {
    action: 'grant',
    client,
    room,
    member: pilot.me,
    role: 'copilot',
    craft: host.grant.craft,
    seconds: 120,
    world: false,
    seq: host.next,
  })
  pilot = await remote({ action: 'sync' })
  const command = {
    action: 'do',
    grant: pilot.grant.id,
    command: { type: 'controls', value: { trim: 0.08 } },
  }
  pilot = await remote({ ...command, seq: pilot.next })
  assert.equal(pilot.aircraft[0].state.controls.trim, 0.08)
  host = await a('room', { action: 'revoke', client, room, member: pilot.me, seq: host.next })
  await b('room', { ...command, client: peer, room, seq: pilot.next }, 403)
  assert.equal(
    (await a('room', { action: 'close', client, room, confirm: true, seq: host.next })).closed,
    true,
  )
  await a('auth', { action: 'logout' })
  await b('auth', { action: 'logout' })
  report('controller grant, trim, revocation, close')
  return {
    requests: checks,
    authenticatedContexts: 2,
    guestContexts: 1,
    permissions: 'owner, spectator, copilot',
    revocations: 2,
  }
}
