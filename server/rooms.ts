import { createHash, randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  RoomOp,
  isPilot,
  Snapshot,
  LEASE_MS,
  SESSION_MS,
  BEAT_MS,
  CAPTURE_MS,
  type SessionGrant,
  type Role,
  type Audit,
} from '../src/engine/session.ts'
import { HZ } from '../src/engine/sim.ts'
import type { Action } from '../src/engine/commands.ts'
import type { Setup } from '../src/engine/game.ts'
import { Problem, type SQL } from './storage.ts'
import { act, fly, makeShip, halt, projection, resetShip, type Ship } from './airspace.ts'

type Person = { id: string; principal: string; alias: string; seen: number; seq: number; grant: SessionGrant }
type Request = { id: string; by: string; craft: string; grant: string; until: number; image?: string }
type Room = {
  id: string
  host: string
  revision: number
  at: number
  frac: number
  expires: number
  members: Person[]
  ships: Ship[]
  audit: z.infer<typeof Audit>[]
  request?: Request
}
type Operation = Exclude<RoomOp, { action: 'create' }>
type Extras = Pick<Snapshot, 'requested' | 'replay' | 'image'>
export type Identity = { uid: string; session: string }
const unavailable = () => new Problem(404, 'This airspace is unavailable.')
const denied = () => new Problem(403, 'No active permission for that action.')
const scope = (
  r: Room,
  p: Person,
  craft: string,
  role: Role,
  expires: number,
  world = false,
): SessionGrant => ({
  v: 1,
  id: randomUUID(),
  room: r.id,
  member: p.id,
  craft,
  role,
  issued: r.at,
  expires,
  world,
})
function log(r: Room, person: Person, event: string, target?: string) {
  r.audit.push({ at: r.at, member: person.id, event, target })
  // Recent operational audit, no coordinates, account names, tokens, raw commands or screenshots.
  r.audit = r.audit.filter((a) => a.at > r.at - 15 * 60 * 1000).slice(-256)
}
function revoke(r: Room, p: Person, reason: string) {
  const g = p.grant
  if (isPilot(g.role)) halt(r.ships.find((a) => a.id === g.craft)!)
  if (r.request?.by === p.id) r.request = undefined
  p.grant = scope(r, p, g.craft, 'spectator', r.expires)
  log(r, p, reason)
}
function join(r: Room, principal: string, alias: string, host = false) {
  const id = randomUUID()
  const p = { id, principal, alias, seen: r.at, seq: 0 } as Person
  p.grant = scope(r, p, r.ships[0].id, host ? 'pilot' : 'spectator', r.expires, host)
  r.members.push(p)
  log(r, p, host ? 'host' : 'join')
  return p
}
function setupRoom(setup: Setup, principal: string, alias: string, now: number) {
  const r: Room = {
    id: randomUUID(),
    host: '',
    revision: 1,
    at: now,
    frac: 0,
    expires: now + SESSION_MS,
    members: [],
    ships: [makeShip(setup, '')],
    audit: [],
  }
  const p = join(r, principal, alias, true)
  r.host = p.id
  r.ships[0].owner = p.id
  return r
}
function setTime(r: Room, now: number) {
  const before = r.at,
    elapsed = Math.max(0, now - before)
  for (const s of r.ships) {
    const pilot = r.members.find((p) => isPilot(p.grant.role) && p.grant.craft === s.id)
    if (!pilot) continue
    const valid = Math.min(now, pilot.seen + LEASE_MS, pilot.grant.expires)
    fly(s, Math.floor((Math.max(0, valid - before) * HZ + r.frac) / 1000))
  }
  r.at = before + elapsed
  r.frac = (r.frac + elapsed * HZ) % 1000
  let changed = false
  for (const member of r.members) {
    if (
      member.grant.role !== 'spectator' &&
      (member.grant.expires <= r.at || member.seen + LEASE_MS <= r.at)
    ) {
      revoke(r, member, 'expired')
      changed = true
    }
  }
  if (r.request && r.request.until <= r.at) {
    r.request = undefined
    changed = true
  }
  return changed
}
function view(r: Room, p: Person, extras: Extras = {}): Snapshot {
  const req = r.request
  return {
    v: 1,
    room: r.id,
    host: r.host,
    revision: r.revision,
    serverTime: r.at,
    expires: r.expires,
    me: p.id,
    next: p.seq + 1,
    grant: p.grant,
    members: r.members.map((m) => ({
      id: m.id,
      alias: m.alias,
      online: m.seen + LEASE_MS > r.at,
      role: m.grant.role,
      craft: m.grant.craft,
      expires: m.grant.expires,
      world: m.grant.world,
    })),
    aircraft: r.ships.map(projection),
    audit:
      p.id === r.host
        ? r.audit.slice(-32)
        : r.audit.filter((e) => e.member === p.id || e.target === p.id).slice(-10),
    capture:
      req && !req.image && p.id === r.host ? { id: req.id, craft: req.craft, expires: req.until } : undefined,
    ...extras,
  }
}
function assign(r: Room, host: Person, op: Extract<RoomOp, { action: 'grant' | 'revoke' }>) {
  if (r.host !== host.id) throw denied()
  const member = r.members.find((m) => m.id === op.member)
  if (!member) throw unavailable()
  if (op.action === 'revoke' || op.role === 'spectator') {
    revoke(r, member, 'revoked')
    log(r, host, 'revoke', member.id)
    return
  }
  if (member.seen + LEASE_MS <= r.at) throw new Problem(409, 'The other pilot has disconnected.')
  if (op.world && op.role !== 'agent' && member.id !== r.host) throw denied()
  let ship = r.ships.find((s) => s.id === op.craft)
  if (op.craft === 'new') {
    if (op.role !== 'pilot') throw new Problem(422, 'Create an independent aircraft with the pilot role.')
    ship = r.ships.find((s) => s.owner === member.id)
    if (!ship) {
      const first = r.ships[0]
      const { x, y, z, heading } = first.state
      const scale = 1 + Math.floor(r.ships.length / 2),
        side = r.ships.length % 2 ? 1 : -1
      ship = makeShip(
        {
          ...first.setup,
          start: 'air',
          departure: { x: x + side * scale * 60, y: y + 20, z: z + 65 * scale, heading, start: 'air' },
        },
        member.id,
      )
      r.ships.push(ship)
    }
  }
  if (!ship) throw unavailable()
  if (member.grant.role !== 'spectator') revoke(r, member, 'reassigned')
  if (isPilot(op.role)) {
    for (const old of r.members) {
      if (old.grant.craft === ship.id && isPilot(old.grant.role)) revoke(r, old, 'handed off')
    }
    // No automatic transfer on expiry/disconnect. A new explicit grant resumes the aircraft.
    ship.state.paused = false
  }
  member.grant = scope(
    r,
    member,
    ship.id,
    op.role,
    Math.min(r.expires, r.at + op.seconds * 1000),
    op.world || member.id === r.host,
  )
  log(r, host, 'grant ' + op.role, member.id)
}
function permitted(role: Role, c: Action) {
  if (role === 'spectator') return false
  if (c.type === 'telemetry' || role === 'agent') return true
  if (role === 'pilot')
    return ['controls', 'pause', 'reset', 'recover', 'cancel', 'aircraft', 'replay', 'capture'].includes(
      c.type,
    )
  if (role === 'copilot')
    return c.type === 'controls' && Object.keys(c.value).every((k) => k === 'trim' || k === 'assist')
  if (role === 'director') return ['camera', 'track', 'capture'].includes(c.type)
  return role === 'operator' && c.type === 'experiment'
}
function command(r: Room, p: Person, op: Extract<RoomOp, { action: 'do' }>): Extras {
  const g = p.grant,
    c = op.command
  if (
    g.id !== op.grant ||
    g.room !== r.id ||
    g.member !== p.id ||
    g.expires <= r.at ||
    g.role === 'spectator'
  )
    throw denied()
  const ship = r.ships.find((s) => s.id === g.craft)
  if (!ship) throw unavailable()
  if (!(p.id === r.host && g.role === 'pilot') && !permitted(g.role, c)) throw denied()
  if (c.type === 'load' || c.type === 'world') {
    if (!g.world || !isPilot(g.role)) throw denied()
    const world = c.type === 'load' ? c.setup.world : c.world
    for (const a of r.ships) {
      resetShip(
        a,
        c.type === 'load' && a.id === ship.id ? c.setup : { ...a.setup, world, departure: undefined },
      )
    }
    r.request = undefined
  } else if (c.type === 'capture') {
    if (r.request && r.request.until > r.at && !r.request.image)
      throw new Problem(409, 'A scene capture is in progress.')
    const request = { id: randomUUID(), by: p.id, craft: ship.id, grant: g.id, until: r.at + CAPTURE_MS }
    r.request = request
    log(r, p, 'request still')
    return { requested: request.id }
  } else if (c.type === 'replay' && c.operation === 'read') {
    if (Buffer.byteLength(JSON.stringify(ship.tape)) > 3800000)
      throw new Problem(413, 'Replay exceeds this transport. Use a shorter take.')
    log(r, p, 'read replay')
    return { replay: ship.tape }
  } else act(ship, c)
  const last = r.audit.at(-1)
  if (c.type !== 'controls' || last?.member !== p.id || last.event !== 'controls' || last.at + 2000 < r.at)
    log(r, p, c.type)
  return {}
}
function writeFrame(r: Room, p: Person, op: Extract<RoomOp, { action: 'frame' }>) {
  const request = r.request
  if (p.id !== r.host || !request || request.id !== op.request || request.image) throw denied()
  const img = Buffer.from(op.image.slice(22), 'base64')
  if (
    img.length < 64 ||
    img.readUInt32BE(0) !== 0x89504e47 ||
    img.toString('ascii', 12, 16) !== 'IHDR' ||
    img.readUInt32BE(16) > 1280 ||
    img.readUInt32BE(20) > 1280 ||
    img.toString('ascii', img.length - 8, img.length - 4) !== 'IEND'
  )
    throw new Problem(422, 'Invalid scene still.')
  request.image = op.image
  log(r, p, 'scene captured', request.by)
}
function resolve(r: Room, principal: string, op: Operation, now: number) {
  if (r.expires <= now) throw unavailable()
  let write = setTime(r, now)
  let p = r.members.find((x) => x.principal === principal)
  if (!p && op.action === 'join') {
    p = join(r, principal, op.alias)
    write = true
  }
  if (!p) throw denied()
  const stale = p.seen + LEASE_MS <= r.at
  if (stale && op.action !== 'join') throw new Problem(410, 'Disconnected. Rejoin as a spectator.')
  if (p.seen + BEAT_MS <= r.at || op.action === 'join') {
    p.seen = r.at
    write = true
  }
  const extras: Extras = {}
  if ('seq' in op) {
    if (p.seq + 1 !== op.seq) throw new Problem(409, 'Old or reordered command. Refresh the session.')
    p.seq = op.seq
    p.seen = r.at
    write = true
  }
  switch (op.action) {
    case 'grant':
    case 'revoke':
      assign(r, p, op)
      break
    case 'do':
      Object.assign(extras, command(r, p, op))
      break
    case 'close':
      if (p.id !== r.host) throw denied()
      return { close: true as const }
    case 'leave':
      revoke(r, p, 'left')
      p.seen = r.at - LEASE_MS
      break
    case 'frame':
      writeFrame(r, p, op)
      break
    case 'image': {
      const x = r.request
      if (
        !x ||
        p.grant.id !== op.grant ||
        x.grant !== op.grant ||
        x.by !== p.id ||
        x.id !== op.request ||
        p.grant.role === 'spectator'
      )
        throw denied()
      if (!x.image) throw new Problem(409, 'Waiting for a scene still from the host.')
      extras.image = x.image
      break
    }
  }
  return { close: false as const, p, write, extras }
}
/** The caller supplies the authenticated identity from the Better Auth cookie.
 * Room codes and visible member IDs never grant control. A random per-tab ID
 * separates tabs sharing the same session; it is never returned to other tabs. */
export async function room(
  db: SQL,
  who: Identity,
  data: unknown,
  now = Date.now(),
): Promise<Snapshot | { closed: true }> {
  const op = RoomOp.parse(data)
  const actor = createHash('sha256')
    .update(JSON.stringify([who.uid, who.session, op.client]))
    .digest('hex')
  if (op.action === 'create') {
    const r = setupRoom(op.setup, actor, op.alias, now)
    await db.query('DELETE FROM astra_rooms WHERE updated<$1', [now - SESSION_MS])
    await db.query('INSERT INTO astra_rooms (id,owner,revision,payload,updated) VALUES ($1,$2,1,$3,$4)', [
      r.id,
      who.uid,
      JSON.stringify(r),
      now,
    ])
    return view(r, r.members[0])
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const [row] = (await db.query('SELECT payload,revision FROM astra_rooms WHERE id=$1', [op.room])).rows
    if (!row) throw unavailable()
    const r = JSON.parse(String(row.payload)) as Room
    const revision = Number(row.revision)
    const result = resolve(r, actor, op, now)
    if (result.close) {
      const removed = await db.query(
        'DELETE FROM astra_rooms WHERE id=$1 AND owner=$2 AND revision=$3 RETURNING id',
        [r.id, who.uid, revision],
      )
      if (removed.rows.length) return { closed: true }
      continue
    }
    if (result.write) {
      r.revision = revision + 1
      const updated = await db.query(
        'UPDATE astra_rooms SET payload=$1,revision=$2,updated=$3 WHERE id=$4 AND revision=$5 RETURNING id',
        [JSON.stringify(r), r.revision, r.at, r.id, revision],
      )
      if (!updated.rows.length) continue
    }
    return view(r, result.p, result.extras)
  }
  throw new Problem(409, 'Another pilot updated the room. Request a fresh snapshot.')
}
