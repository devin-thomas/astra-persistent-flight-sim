import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { pickup, slipstream } from '../src/view/spray.ts'
import { carriage } from '../src/view/undercarriage.ts'
import { runoff } from '../src/view/rain-study.ts'
import { bodyDatum } from '../src/view/optics.ts'
import { tarmac, tyreContact, stripeAt } from '../src/view/pavement.ts'
import { release } from '../src/view/render.ts'
import { worldAt } from '../src/providers/airports.ts'
import { sound, coursePoint } from '../src/engine/world.ts'
import { fleet } from '../src/engine/aircraft.ts'
import { HZ } from '../src/engine/sim.ts'

test('contact darkening follows each compressed or airborne tyre, not the aircraft origin', () => {
  for (const { id } of Object.values(fleet)) {
    const wheels = carriage(id, true)
    const body = new T.Group()
    body.add(wheels.root)
    const contact = tyreContact(id, wheels.axles)
    const centre = new T.Vector3()
    for (const pitch of [0, 0.19, -0.17])
      for (const lean of [0, 0.12, -0.12])
        for (const compression of [0, 0.08]) {
          const heading = -0.46
          body.position.set(-440, sound.elevation + bodyDatum(id, pitch, lean, 0) - compression, 716)
          body.rotation.set(pitch, -heading, -lean, 'YXZ')
          wheels.animate(0, 2, 0.34, compression)
          contact.update(sound.elevation, heading, 0)
          let carrying = 0
          for (const { mesh, tyre, occlusion, clearance } of contact.patches) {
            tyre.getWorldPosition(centre)
            assert.equal(mesh.position.x, centre.x)
            assert.equal(mesh.position.z, centre.z)
            assert.equal(mesh.visible, occlusion.value > 0)
            if (clearance < 0.01) carrying++
            if (clearance > 0.44) assert.equal(occlusion.value, 0)
            if (lean === 0 && pitch === 0) assert.ok(occlusion.value > 0.99)
          }
          if (lean === 0) assert.ok(carrying >= 1)
          if (pitch > 0) assert.ok(carrying < contact.patches.length)
        }
    contact.update(0, 0, 1)
    assert.equal(contact.group.visible, false)
    release(contact.group)
    release(body)
  }
})
test('spray is wet, moving, loaded, strip-bound and fades in after touchdown', () => {
  const state = { phase: 'ground' as const, tick: 1200, speed: 32, touchdown: null }
  for (const world of [sound, worldAt('KSAT'), worldAt('LSZH')]) {
    const full = (x: number, z: number, clearance = 0, wet = 1) =>
      pickup(world, coursePoint(world, x, z, 0), clearance, state, wet)
    assert.equal(full(0, 0), 1)
    assert.equal(full(world.runway.width / 2 + 0.01, 0), 0)
    assert.equal(full(0, world.runway.length / 2 + 0.01), 0)
    assert.equal(full(0, 0, 0.062), 0)
    assert.equal(full(0, 0, 0, 0), 0)
    for (const phase of ['crashed', 'air'] as const)
      assert.equal(pickup(world, { x: 0, z: 0 }, 0, { ...state, phase }, 1), 0)
    assert.equal(pickup(world, { x: 0, z: 0 }, 0, { ...state, speed: 0 }, 1), 0)
    const touchdown = { tick: 1200, sink: 2.7, bank: 0 }
    const spray = (tick: number) => pickup(world, { x: 0, z: 0 }, 0, { ...state, touchdown, tick }, 1)
    assert.equal(spray(1200), 0)
    assert.ok(spray(1202) < spray(1205))
    assert.equal(spray(1212), 1)
  }
})
test('canopy runoff and spray turn with the airframe; tick phase is bounded and deterministic', () => {
  const wet = { heading: 0, tick: 36, velocity: { x: 0, y: 0, z: -40 } }
  const wind = { east: 7, north: 3 }
  assert.deepEqual(slipstream(wet, wind), { aft: 37, side: 7 })
  const reverse = slipstream({ ...wet, heading: Math.PI, velocity: { x: 0, y: 0, z: 40 } }, wind)
  assert.ok(Math.abs(reverse.aft - 43) < 1e-10)
  assert.ok(Math.abs(reverse.side + 7) < 1e-10)
  assert.deepEqual(runoff(wet, wind), runoff({ ...wet, tick: 36 + 2048 * HZ }, wind))
  assert.notEqual(runoff(wet, wind).phase, runoff({ ...wet, tick: 37 }, wind).phase)
  const storm = runoff(wet, { east: -400, north: -400 })
  assert.equal(storm.aft, 0.24)
  assert.equal(storm.side, -0.08)
})
test('paint coverage is mip-filtered with the asphalt atlas, independent of baked colour', () => {
  const { path } = tarmac(sound, true)
  const ink = path.userData.ownedTextures[0] as T.DataTexture
  const { data, width, height } = ink.image
  const runway = sound.runway
  let white = 0
  assert.ok(ink.generateMipmaps && data)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = runway.width * ((i + 0.5) / width - 0.5)
      const z = runway.length * ((j + 0.5) / height - 0.5)
      const paint = stripeAt(runway.width, runway.length, x, z)
      assert.equal(data[(j * width + i) * 4 + 3], paint ? 255 : 0)
      if (paint) white++
    }
  assert.ok(white > 0 && white < (width * height) / 2)
  release(path)
})
