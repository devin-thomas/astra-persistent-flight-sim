import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { fleet } from '../src/engine/aircraft.ts'
import { HZ, spawn, HANGAR } from '../src/engine/sim.ts'
import { readings } from '../src/engine/readout.ts'
import { makeWorld, sound } from '../src/engine/world.ts'
import { Activity } from '../src/engine/activity.ts'
import { aircraftModel } from '../src/view/model.ts'
import { bodyDatum, pavement, stroke } from '../src/view/optics.ts'
import { release } from '../src/view/render.ts'
import { cockpit } from '../src/view/cockpit.ts'
import { chase, offscreen, gate } from '../src/view/guide.ts'
function matrices(body: T.Group) {
  body.updateMatrixWorld(true)
  const values: number[] = []
  body.traverse((o) => {
    values.push(...o.matrixWorld.elements, Number(o.visible))
  })
  assert.ok(values.every(Number.isFinite))
  return values
}
test('four aircraft: skip, seek and 24/60/120 Hz presentation reconstruct the same hinges and static poses', () => {
  for (const a of Object.values(fleet)) {
    const s = spawn(a, { ...HANGAR, y: 191, start: 'air' })
    const runs = []
    for (const rate of [24, 60, 120, 1]) {
      const craft = aircraftModel({ ...a, accent: '#315bad' }, true)
      const target = []
      for (let n = 0; n <= 720; n += HZ / rate) {
        const t = n / HZ
        s.tick = n
        s.agl = 48 + 48 * Math.cos(t)
        s.controls.roll = Math.sin(2 * t)
        s.controls.brake = Number(n % 240 < 120)
        s.controls.yaw = Math.cos(3 * t)
        s.controls.throttle = n < 120 ? 0 : n > 480 ? 1 : 0.33
        const before = structuredClone(s)
        craft.animate(t, s.controls.throttle, s.agl, s)
        assert.deepEqual(s, before)
        if (n % 120 === 0) {
          const pose = matrices(craft.body)
          craft.animate(t, s.controls.throttle, s.agl, s)
          assert.deepEqual(matrices(craft.body), pose)
          target.push(pose)
          if (a.id !== 'halo') {
            const [left, right] = craft.joins.filter((j) => j.channel === 'roll')
            assert.ok(Math.abs(left.hinge.quaternion.x + right.hinge.quaternion.x) < 1e-6)
            assert.ok(Math.abs(left.hinge.quaternion.x) < 0.16)
          }
        }
      }
      let blades = 0
      craft.body.traverse((o) => {
        if (o.name === 'lift impeller' || o.name === 'compressor') blades++
        if (o instanceof T.Mesh && a.id === 'jet' && o.material.emissive)
          assert.equal(o.material.emissive.getHex(), 0)
      })
      assert.equal(blades, a.id === 'halo' ? 6 : a.id === 'jet' ? 2 : 0)
      release(craft.body)
      runs.push(target)
    }
    for (const r of runs.slice(1)) assert.deepEqual(r, runs[0])
  }
})
test('compression moves the fuselage rather than sinking wheels into the strip', () => {
  for (const a of Object.values(fleet)) {
    const s = spawn(a, HANGAR)
    const craft = aircraftModel(a)
    s.phase = 'ground'
    s.agl = 0
    s.touchdown = { tick: 200, bank: 0, sink: 3.01427 }
    let max = 0
    for (const t of [198, 200, 201, 203, 206, 210, 225, 240, 268]) {
      s.tick = t
      const mm = stroke(a.id, s)
      max = Math.max(mm, max)
      craft.animate(t / HZ, 0, 0, s)
      craft.body.position.set(0, bodyDatum(a.id, 0, 0, 0) - mm, 0)
      craft.body.updateMatrixWorld(true)
      for (const { tyre } of craft.wheels.axles) {
        const bottom = new T.Box3().setFromObject(tyre, true).min.y
        assert.ok(Math.abs(bottom - pavement) < 0.015)
      }
    }
    assert.ok(max > 0.08 && max < 0.18)
    assert.equal(stroke(a.id, s), 0)
    release(craft.body)
  }
})
test('seat: eye clearance, HUD numbers and bank at pitch extremes and two aspects', () => {
  const camera = new T.PerspectiveCamera(68, 16 / 9, 0.18, 32000)
  for (const a of Object.values(fleet)) {
    const s = spawn(a, HANGAR)
    const seat = cockpit(a)
    camera.add(seat.g)
    for (const aspect of [16 / 9, 390 / 844])
      for (const pitch of [-0.37, 0, 0.34]) {
        camera.aspect = aspect
        camera.updateProjectionMatrix()
        s.agl = 136.1
        s.heading = Math.PI * 1.998
        s.speed = 93.7
        s.pitch = pitch
        s.bank = -0.382
        s.velocity.y = -3.11
        seat.draw(s, aspect, 1.24)
        const read = readings(s)
        assert.deepEqual(
          [read.knots, read.feet, read.heading, read.climb, read.bank],
          [182, 447, 0, -612, -22],
        )
        seat.g.updateMatrixWorld(true)
        const panel = seat.g.getObjectByName('flight display') as T.Mesh
        const b = new T.Box3().setFromObject(panel, true)
        assert.ok(b.max.z < -0.18)
        const lo = b.min.project(camera),
          hi = b.max.project(camera)
        assert.ok(lo.x >= -1 && hi.x <= 1 && lo.y >= -1 && hi.y < -0.14)
      }
    release(seat.g)
  }
})
test('guide is outside flight logic, handles targets behind camera and preserves radius and activity rules', () => {
  const camera = new T.PerspectiveCamera(54, 16 / 9, 0.18, 32000)
  camera.updateMatrixWorld()
  const origin = { x: 480, y: 0, z: 480 }
  assert.equal(offscreen(camera, origin, { x: 480, y: 0, z: 0 }), null)
  assert.ok(offscreen(camera, origin, { x: 3000, y: 0, z: 960 })!.left > 50)
  assert.ok(offscreen(camera, origin, { x: 480, y: 0, z: 960 })!.top > 50)
  const w = makeWorld(sound)
  const mesh = gate()
  const s = spawn(fleet.prop, HANGAR)
  const outcomes = []
  for (const state of [false, true]) {
    const trial = new Activity('race')
    mesh.visible = state
    for (const [k, v] of w.course.entries()) {
      Object.assign(s, v, { tick: (k + 1) * 120, x: v.x + 78.01 })
      trial.update(w, s)
      assert.equal(trial.index, k)
      s.x = v.x + 77.99
      trial.update(w, s)
      assert.equal(trial.index, k + 1)
      s.bank = 0.512
      assert.equal(chase(s, true).roll, 0)
      assert.equal(chase(s, false).roll, -s.bank * 0.19)
    }
    outcomes.push(trial.result)
  }
  assert.equal(w.course.length, 6)
  assert.deepEqual(outcomes[0], outcomes[1])
  release(mesh)
})
