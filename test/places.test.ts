import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { runways, worldAt } from '../src/providers/airports.ts'
import { makeWorld, sound, runwayFrame } from '../src/engine/world.ts'
import { airfield } from '../src/view/scenery.ts'
import { stripeAt } from '../src/view/pavement.ts'
import { quarters, districtAtlas } from '../src/view/district.ts'
import { release } from '../src/view/render.ts'
import { pavement } from '../src/view/optics.ts'
import { landscape } from '../src/view/land.ts'
import { air } from '../src/view/air.ts'
import { profiles } from '../src/engine/quality.ts'
const close = (a: number, b: number, m = 0.001) => assert.ok(Math.abs(a - b) < m, `${a} vs ${b}`)
test('each shipped airport and generated limits: one asphalt surface, aligned visible strip, clear edges', () => {
  const definitions = [
    ...runways.map(([code]) => worldAt(code)),
    ...[0, 45, 90, 180, 221, 317, 359].map((bearing, j) => ({
      ...sound,
      runway: { ...sound.runway, width: j % 2 ? 15 : 110, length: j % 2 ? 5700 : 550, bearing },
    })),
  ]
  for (const config of definitions) {
    const w = makeWorld(config)
    const { width, length } = config.runway
    const field = airfield(w, true)
    field.updateMatrixWorld(true)
    const strip = field.getObjectByName('runway') as T.Mesh<T.PlaneGeometry>
    assert.ok(strip)
    const positions = strip.geometry.attributes.position
    assert.equal(positions.count, 4)
    for (let j = 0; j < positions.count; j++) {
      const q = new T.Vector3().fromBufferAttribute(positions, j).applyMatrix4(strip.matrixWorld)
      const { across, along } = runwayFrame(config, q.x, q.z)
      close(Math.abs(across), width * 0.5)
      close(Math.abs(along), length * 0.5)
      close(q.y, config.elevation + pavement)
      assert.equal(stripeAt(width, length, across * 1.01, along), false)
    }
    let count = 0
    const matrix = new T.Matrix4()
    const v = new T.Vector3()
    strip.parent!.traverse((o) => {
      if (!(o instanceof T.InstancedMesh) || o.name !== 'infill/lamp') return
      for (let n = 0; n < o.count; n++) {
        o.getMatrixAt(n, matrix)
        v.setFromMatrixPosition(matrix).applyMatrix4(o.matrixWorld)
        const { across } = runwayFrame(config, v.x, v.z)
        assert.ok(Math.abs(across) > width * 0.5 + 1)
        count++
      }
    })
    assert.ok(count >= 18)
    assert.equal(stripeAt(width, length, width * 0.5 - 1, 0), true)
    assert.equal(stripeAt(width, length, 0, length * 0.5 + 2), false)
    assert.equal(stripeAt(width, length, width * 0.096, length * 0.5 - 23), true)
    release(field)
  }
})
test('procedural district: seed-stable addresses, foundations and runway exclusion; reload with live water', () => {
  let sea = false
  const w = makeWorld(worldAt('KSAT'), () => (sea ? -40 : 247))
  const sectors = quarters(w)
  assert.ok(sectors.length > 96)
  assert.deepEqual(sectors, quarters(w))
  for (const { i, j, homes } of sectors)
    for (const p of homes) {
      const q = runwayFrame(w.config, p.x, p.z)
      assert.ok(Math.abs(q.across) > 100 || Math.abs(q.along) > w.config.runway.length * 0.5 + 150)
      close(p.y, w.raw(p.x, p.z))
      assert.ok(Math.abs(p.x - i * 192) + p.w * 0.5 < 89)
      assert.ok(Math.abs(p.z - j * 192) + p.d * 0.5 < 89)
    }
  const ink = districtAtlas(w, true)
  const bytes = ink.atlas.image.data!
  assert.ok(bytes.some((x) => x > 0))
  sea = true
  ink.update()
  assert.equal(quarters(w).length, 0)
  assert.equal(
    bytes.some((x) => x > 0),
    false,
  )
  ink.atlas.dispose()
})
test('conifer roots, shore and LOD share geometry; no open-water or runway trees', () => {
  for (const seed of [sound.seed, 3411]) {
    const w = makeWorld({ ...sound, seed })
    const q = profiles.economy
    const env = air(w, q)
    const t = landscape(w, q, env.rig)
    let roots = 0,
      waves = 0,
      near = 0
    const m = new T.Matrix4(),
      v = new T.Vector3()
    t.group.updateMatrixWorld(true)
    for (const tile of t.tiles.values()) {
      const soil = tile.getObjectByName('ground') as T.Mesh | undefined
      const sea = tile.getObjectByName('water') as T.Mesh | undefined
      if (sea && soil) {
        const a = soil.geometry.attributes.position,
          b = sea.geometry.attributes.position
        const bed = sea.geometry.attributes.bed
        assert.equal(a.count, b.count)
        for (let n = 0; n < a.count; n++) {
          close(bed.getX(n), a.getY(n))
          close(b.getX(n), a.getX(n))
          close(b.getZ(n), a.getZ(n))
          close(b.getY(n), 0)
          waves++
        }
      }
      const stems = tile.getObjectByName('near branch mass') as T.InstancedMesh | undefined
      const crowns = tile.getObjectByName('anchored crowns') as T.InstancedMesh | undefined
      if (crowns) {
        assert.equal(crowns.count, stems?.count)
        near += stems?.visible ? 1 : 0
      }
      for (const k of ['anchored crowns', 'branch clusters']) {
        const c = tile.getObjectByName(k) as T.InstancedMesh | undefined
        if (!c) continue
        for (let i = 0; i < c.count; i++) {
          c.getMatrixAt(i, m)
          v.setFromMatrixPosition(m).applyMatrix4(c.matrixWorld)
          assert.ok(v.y > 1.8)
          const f = runwayFrame(w.config, v.x, v.z)
          assert.ok(
            Math.abs(f.across) >= w.config.runway.width * 0.5 + 85 ||
              Math.abs(f.along) > w.config.runway.length * 0.5 + 203,
          )
          roots++
        }
      }
    }
    assert.ok(roots > 70)
    assert.ok(waves > 500)
    assert.ok(near <= 4)
    release(t.group)
    release(env.group)
  }
})
