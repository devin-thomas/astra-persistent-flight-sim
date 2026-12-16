import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { drawWindow, spanBoxes } from '../src/view/draw-window.ts'
import { profiles } from '../src/engine/quality.ts'
import { makeWorld, sound, dream, rebase } from '../src/engine/world.ts'
import { landscape } from '../src/view/land.ts'
import { air } from '../src/view/air.ts'
import { release } from '../src/view/render.ts'

test('draw window: gaps stay in order and a rejected tail can return after a cut', () => {
  const g = new T.BufferGeometry()
  const xyz = [-5, 0, 0, 0, 0, 0, 4, 0, 0]
  const indices = [0, 1, 2, 1, 0].flatMap((n, i) => Array(i === 4 ? 27 : 288).fill(n))
  const r = spanBoxes(xyz, indices, 1920, -3840)
  g.setIndex(indices)
  const eye = new T.Frustum().setFromProjectionMatrix(new T.Matrix4())
  function view(dx: number) {
    return drawWindow(g, r, eye, new T.Vector3(-1920 + dx, 0, 3840), new T.Box3())
  }
  assert.equal(view(0), true)
  assert.deepEqual(g.drawRange, { start: 288, count: 864 })
  assert.equal(view(30), false)
  assert.equal(g.drawRange.count, 0)
  assert.equal(view(5), true)
  assert.deepEqual(g.drawRange, { start: 0, count: indices.length })
  assert.equal(view(-4), true)
  assert.deepEqual(g.drawRange, { start: 576, count: 288 })
  assert.deepEqual(Array.from(g.index!.array), indices)
})

test('draw window: reject only triangles outside a common plane across rebases, banks and reverse cuts', () => {
  let inspected = 0,
    withheld = 0
  const box = new T.Box3(),
    p = new T.Vector3(),
    vp = new T.Matrix4(),
    frustum = new T.Frustum()
  for (const [cfg, q] of [
    [sound, profiles.balanced],
    [dream, profiles.economy],
  ] as const) {
    const w = makeWorld(cfg),
      env = air(w, q),
      terrain = landscape(w, q, env.rig)
    const camera = new T.PerspectiveCamera(53, 16 / 9, 0.18, 32000)
    for (const x of [-1900, -481, -479, 479, 481, 1900, 481, 0]) {
      rebase(w.origin, { x, y: 490, z: 0 })
      terrain.shift(x, 0)
      camera.position.set(x - w.origin.x, 490, 12)
      camera.rotation.set(-0.23, x / 833, x / 1470, 'YXZ')
      terrain.clip(camera)
      terrain.group.updateMatrixWorld(true)
      frustum.setFromProjectionMatrix(
        vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        camera.coordinateSystem,
      )
      for (const tile of terrain.tiles.values())
        for (const m of tile.children) {
          if (!(m instanceof T.Mesh) || !['ground', 'water'].includes(m.name)) continue
          const g = m.geometry,
            buf = g.attributes.position,
            idx = g.index!
          const { start, count } = g.drawRange
          assert.ok(!m.castShadow)
          if (m.visible) {
            assert.ok(start % 3 === 0 && count % 3 === 0 && count > 0 && start + count <= idx.count)
            withheld += (idx.count - count) / 3
          }
          for (let i = 0; i < idx.count; i += 3) {
            if (m.visible && i >= start && i < start + count) continue
            box.makeEmpty()
            for (let j = 0; j < 3; j++)
              box.expandByPoint(p.fromBufferAttribute(buf, idx.getX(i + j)).applyMatrix4(m.matrixWorld))
            assert.ok(!frustum.intersectsBox(box), m.name + ' triangle lost at ' + x)
            inspected++
          }
        }
    }
    release(terrain.group)
    release(env.group)
  }
  assert.ok(inspected > 200000)
  assert.ok(withheld > 10000)
})
