import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { aircraftModel } from '../src/view/model.ts'
import {
  bodyDatum,
  gear,
  gearTravel,
  pavement,
  sunVector,
  groundShadow,
  bottom,
  fresnel,
  transmittance,
  projectedHeight,
} from '../src/view/optics.ts'
import { heights, landscape } from '../src/view/land.ts'
import { air } from '../src/view/air.ts'
import { release } from '../src/view/render.ts'
import { profiles } from '../src/engine/quality.ts'
import { fleet } from '../src/engine/aircraft.ts'
import { Flight } from '../src/engine/game.ts'
import { hop } from '../src/engine/commands.ts'
import { sound, dream, makeWorld, rebase } from '../src/engine/world.ts'
import { patches, siteSeed, treeSites } from '../src/view/cells.ts'
import { airfield } from '../src/view/scenery.ts'

test('loaded tyres touch the visible strip; no state mutation or 25 m cutoff', () => {
  for (const [width, bearing] of [
    [15, 0],
    [52, 92],
    [110, 221],
    [83, 359],
  ]) {
    const w = makeWorld({ ...sound, runway: { ...sound.runway, width, bearing } })
    const field = airfield(w)
    const pavementMesh = field.getObjectByName('pavement') ?? field.children[0].children[0]
    field.updateMatrixWorld(true)
    const top = new T.Box3().setFromObject(pavementMesh).max.y
    assert.ok(Math.abs(top - w.config.elevation - pavement) < 0.001)
    for (const a of Object.values(fleet)) {
      const s = w.spawn('runway'),
        craft = aircraftModel(a)
      craft.body.rotation.set(0, -s.heading, 0, 'YXZ')
      craft.body.position.set(s.x, s.y + bodyDatum(a.id, 0, 0, 0), s.z)
      craft.animate(0, 0, 0)
      craft.body.updateMatrixWorld(true)
      for (const { tyre } of craft.wheels.axles) {
        const low = new T.Box3().setFromObject(tyre, true).min.y
        assert.ok(Math.abs(low - top) < 0.02, a.id + ' contact ' + (low - top))
      }
      const curve = Array.from({ length: 201 }, (_, i) => gearTravel(a.id, i * 0.5))
      assert.ok(curve.every((f, i) => f >= 0 && f <= 1 && (!i || f - curve[i - 1] < 0.013)))
      assert.equal(curve.at(-1), gear[a.id].fixed ? 0 : 1)
      release(craft.body)
    }
    assert.ok(gear.prop.body > 1.32 + 0.12, 'prop arc')
    release(field)
    w.release()
  }
  const load = hop[1]
  assert.ok(load.type === 'load')
  const f = new Flight(load.setup)
  for (const c of hop) {
    if (c.type === 'controls') f.apply(c)
    if (c.type === 'advance')
      for (let i = 0; i < c.ticks; i++) {
        f.advance()
        assert.equal(gearTravel('prop', f.state.agl), 0)
      }
  }
  assert.equal(f.state.tick, 7080)
  assert.equal(f.state.touchdown?.tick, 4651)
  assert.ok(Math.abs(f.state.touchdown!.sink - 3.0142704894446593) < 1e-10)
  assert.equal(f.activity.result?.tick, 4651)
  f.release()
})
test('projection, solar direction, attenuation and level shadow geometry in SI units', () => {
  assert.ok(Math.abs(projectedHeight(1, 10, 540, 40) - 74.18189) < 0.001)
  for (const cfg of [sound, dream]) {
    const w = makeWorld(cfg),
      env = air(w, profiles.balanced)
    for (const x of [-481, 479, 481, 960, 20700000])
      for (const elevation of [12, 55])
        for (const azimuth of [26, 206]) {
          const c = new T.PerspectiveCamera()
          c.position.set(x, Math.abs(x) % 2500, 101)
          rebase(w.origin, c.position)
          const s = sunVector(azimuth, elevation)
          env.rig.state.sun.copy(s)
          env.animate(c, 0, 0, new T.Vector3(18, 217, 34))
          assert.equal(env.sky.position.distanceTo(c.position), 0)
          assert.ok(
            env.key.position.clone().sub(env.key.target.position).angleTo(env.rig.sun.value) <
              (0.5 * Math.PI) / 180,
          )
          for (const h of [0, 1, 7, 91, 92, 93]) {
            const p = new T.Vector3(10, 19 + h, 15)
            const shadow = groundShadow(p, s, h)
            assert.ok(Math.abs(shadow.y - 19) < 1e-6)
            assert.ok(
              Math.abs(
                Math.hypot(p.x - shadow.x, p.z - shadow.z) - h / Math.tan((elevation * Math.PI) / 180),
              ) < 0.001,
            )
          }
        }
    for (const d of [0, 1e-10, 0.00019, 0.002]) {
      for (const y of [0, 1e-9, 100, 5000]) {
        const readings = [150, 600, 1600, 3000].map((m) => transmittance(m, 0, y, d))
        assert.ok(
          readings.every((f, i) => Number.isFinite(f) && f >= 0 && f <= 1 && (!i || f <= readings[i - 1])),
        )
        assert.ok(Math.abs(transmittance(600, 0, y, d) - transmittance(600, y, 0, d)) < 1e-7)
      }
    }
    release(env.group)
    w.release()
  }
  assert.ok(fresnel(0.04) > fresnel(0.8) && bottom(0.14) > bottom(12) && bottom(-1) === 1)
})
test('ranked trees survive positive/negative, diagonal and equal-sum origins; density only adds', () => {
  const w = makeWorld(sound)
  for (const [x, z] of [
    [0, 0],
    [-960, -960],
    [960, -1920],
    [20700000, -20640000],
  ]) {
    let last = new Map<string, string>()
    for (const q of Object.values(profiles)) {
      const sets = [
        [x, z],
        [x + 960, z],
        [x, z + 960],
        [x + 960, z + 960],
      ].map(([ox, oz]) => {
        const sites = treeSites(w, q, ox, oz).filter(
          (s) => Math.abs(s.x - x) <= 2500 && Math.abs(s.z - z) <= 2500,
        )
        const result = new Map(sites.map((s) => [s.id, [s.x, s.y, s.z].map((k) => k.toFixed(2)).join('/')]))
        assert.equal(result.size, sites.length)
        return result
      })
      for (const other of sets.slice(1)) assert.deepEqual(other, sets[0])
      for (const [k, v] of last) assert.equal(sets[0].get(k), v)
      last = sets[0]
    }
  }
  assert.notEqual(siteSeed(12, 0, 1, 1, 1), siteSeed(12, 1, 0, 1, 1))
  w.release()
})
test('adjacent patch heights match, absolute tile residency survives x=480, retired geometry is disposed', () => {
  const w = makeWorld(sound)
  for (const q of Object.values(profiles)) {
    const { list, centreX, centreZ } = patches(0, 0, q)
    const a = list.find((p) => p.x === 0 && p.z === 0)!,
      b = list.find((p) => p.x === 1920 && p.z === 0)!
    const h1 = heights(w, a, centreX, centreZ),
      h2 = heights(w, b, centreX, centreZ)
    for (let j = 0; j <= a.steps; j++) assert.equal(h1(a.steps, j), h2(0, j))
    const c = list.find((p) => p.x === 3840 && p.z === 0)!,
      h3 = heights(w, c, centreX, centreZ)
    for (let j = 0; j <= b.steps; j += 4) assert.equal(h2(b.steps, j), h3(0, j / 4))
  }
  const env = air(w, profiles.balanced),
    t = landscape(w, profiles.balanced, env.rig)
  let disposed = 0
  for (const g of t.tiles.values())
    g.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.addEventListener('dispose', () => disposed++)
    })
  const first = [...t.tiles.values()]
  rebase(w.origin, { x: 481, y: 700, z: 0 })
  t.shift(481, 0)
  assert.equal(disposed, 0)
  assert.ok(first.every((o) => o.parent === t.group))
  t.shift(1920, 0)
  assert.ok(disposed > 0)
  assert.ok(first.some((o) => o.parent === t.group))
  release(t.group)
  release(env.group)
  w.release()
})
