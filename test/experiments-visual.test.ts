import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { fleet } from '../src/engine/aircraft.ts'
import { makeWorld, dream, sound } from '../src/engine/world.ts'
import { Flight } from '../src/engine/game.ts'
import type { Runtime } from '../src/app/runtime.ts'
import { profiles } from '../src/engine/quality.ts'
import type { View } from '../src/view/scene.ts'
import type { Snapshot } from '../src/engine/session.ts'
import { release } from '../src/view/render.ts'
import { Formation } from '../src/view/formation.ts'
import { Ghost } from '../src/view/ghost.ts'
import { detail } from '../src/view/traffic.ts'
import { fieldBox } from '../src/experiments/loom.ts'
import { orrery, align, filamentCount } from '../src/experiments/orrery.ts'
import { pick } from '../src/experiments/survey.ts'
import { dreamRings, quakeField, atlasField, forceReadout } from '../src/experiments/fields.ts'
import { recorded } from '../src/providers/recorded.ts'
import { worldAt } from '../src/providers/airports.ts'
import { facets } from '../src/view/outcrop.ts'

test('Dreamspace: same world anchors, arbitrary seeds, zero fallback and 240 limits, independent of density and time', () => {
  for (const cfg of [sound, dream, { ...dream, structures: 0 }, { ...dream, structures: 240, seed: 2911 }]) {
    const world = makeWorld(cfg)
    const rings = dreamRings(world)
    assert.equal(rings.length, cfg.kind === 'dream' && cfg.structures ? cfg.structures : 24)
    const root = new T.Group()
    const f = new Flight()
    const rt = {
      flight: { world, state: f.state },
      quality: profiles.balanced,
      view: { mode: 'chase', g: { canvas: { height: 720 } } },
      registry: { parameter: () => 1.65 },
      reduced: false,
    } as unknown as Runtime
    const draw = orrery(rt, root)
    const m = root.getObjectByName('orbital shuttles') as T.InstancedMesh
    const hoops = root.children.filter(
      (o): o is T.InstancedMesh => o.name.startsWith('machined') && o instanceof T.InstancedMesh,
    )
    for (const tick of [0, 230, 893, 1117, 0]) {
      const t = tick / 120
      draw(t)
      assert.equal(hoops[0].count + hoops[1].count, rings.length)
      assert.ok(root.children.length <= 6)
      const matrix = new T.Matrix4()
      for (const [i, r] of rings.entries()) {
        m.getMatrixAt(i, matrix)
        const [x, y, z] = matrix.elements.slice(12)
        const a = r.phase + t * 1.65 * 0.48
        assert.ok(
          Math.hypot(x - (r.x + Math.sin(a) * r.radius), y - (r.y + Math.cos(a) * r.radius), z - r.z) <
            0.0005,
        )
        assert.deepEqual(align(r, 0, 1.65, false), align(r, t, 1.65, true))
      }
    }
    let disposed = 0
    for (const c of root.children)
      if (c instanceof T.InstancedMesh) c.addEventListener('dispose', () => disposed++)
    release(root)
    assert.equal(disposed, 5)
    assert.deepEqual(rings, dreamRings(world))
  }
  assert.ok(filamentCount(8000, 720, 12000) < filamentCount(8000, 720, 500))
  const m = facets(),
    n = facets()
  assert.equal(m.image.data, n.image.data)
  assert.notEqual(m, n)
  m.dispose()
  n.dispose()
})
test('Survey: preserve the original measurements, IDs, solver forces and stable label priority', () => {
  const w = makeWorld(worldAt('KSAT')),
    f = new Flight()
  const atlas = atlasField(recorded.atlas, w, 1)
  assert.equal(atlas[0].site.id, 269635)
  for (const p of atlas) assert.ok(Math.abs(p.y - w.ground(p.x, p.z) - 137) < 1e-6)
  const field = quakeField(recorded.quakes, w, 1)
  for (const [i, q] of field.entries()) {
    const r = recorded.quakes[i]
    assert.equal(q.id, r.id)
    assert.equal(q.height, Math.max(20, 87 * r.mag))
    assert.equal(q.radius, 18 + 2 * Math.sqrt(Math.max(0, r.km)))
    assert.equal(q.x, 16 * r.lon)
    assert.equal(q.z, -27 * r.lat)
  }
  for (let i = 0; i < 900; i++) {
    f.advance()
    for (const [name, v] of Object.entries(forceReadout(f.state)))
      assert.equal(v, f.state.forces[name as 'lift' | 'drag' | 'weight' | 'thrust'])
  }
  const records = [
    { id: 'a', x: 200, y: 120, d: 119 },
    { id: 'b', x: 208, y: 118, d: 121 },
    { id: 'c', x: 180, y: 183, d: 45 },
    { id: 'd', x: 15, y: 429, d: 4 },
  ]
  const chosen = pick(records, 'b', 390, 844, 168).map((a) => a.id)
  assert.deepEqual(chosen, ['b', 'c'])
  assert.deepEqual(
    pick([...records].reverse(), 'b', 390, 844, 168).map((a) => a.id),
    chosen,
  )
})
test('Traffic: interpolated aircraft, epoch replacement, view rebuild and dashed ghost never duplicate', () => {
  const flight = new Flight()
  const world = new T.Group()
  const view = { flight, world, g: { canvas: { height: 720 } }, mode: 'chase' } as unknown as View
  const frame = (x: number, epoch = 'one') =>
    ({
      aircraft: [{ id: 'A', epoch, setup: flight.setup, state: { ...flight.state, x, tick: x } }],
    }) as unknown as Snapshot
  const formation = new Formation()
  formation.update(view, frame(100), frame(0), 'B', 0.25, 1)
  const first = formation.peers.get('A')!
  assert.equal(first.root.position.x, 25)
  assert.ok(first.craft?.body.visible && !first.far.visible)
  formation.update(view, frame(8500), frame(100), 'B', 1, 1)
  assert.ok(!first.craft?.body.visible && first.far.visible)
  assert.equal(world.children.length, 1)
  formation.update(view, frame(19, 'two'), frame(8500), 'B', 0.1, 1)
  const next = formation.peers.get('A')!
  assert.equal(first.root.parent, null)
  assert.equal(next.root.position.x, 19)
  assert.equal(world.children.length, 1)
  view.world = new T.Group()
  formation.update(view, frame(20, 'two'), undefined, 'B', 0, 1)
  assert.equal(world.children.length, 0)
  assert.equal(view.world.children.length, 1)
  const path = [
    { x: 0, y: 0, z: 0, tick: 0 },
    { x: 1, y: 0, z: -20, tick: 24 },
  ]
  const ghost = new Ghost(path)
  ghost.update(view, 12)
  assert.equal(ghost.marker.position.z, -10)
  assert.ok((ghost.root.getObjectByName('replay') as T.Line).material instanceof T.LineDashedMaterial)
  assert.equal(view.world.children.length, 2)
  ghost.dispose()
  formation.dispose()
  assert.equal(view.world.children.length, 0)
  for (const a of Object.values(fleet)) {
    assert.equal(detail(a.id, 10, 720, 54, false), true)
    assert.equal(detail(a.id, 5500, 720, 54, true), false)
  }
})
test('Field always fits the canvas; only deliberate full art spans the centre', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 720],
    [1620, 900],
  ]) {
    for (const mode of [0, 1, 2]) {
      const { x, y, side } = fieldBox(mode, w, h)
      assert.ok(x >= 0 && x + side <= w && y >= 0 && y + side <= h)
      if (mode !== 2) assert.ok(x + side < w / 2 || x > w / 2)
    }
  }
})
