import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { reflectedCamera, beadTile, mirrorSize } from '../src/view/rain-study.ts'

test('reflected projection anchors the pavement, clips below it and leaves the eye untouched', () => {
  for (const system of [T.WebGPUCoordinateSystem, T.WebGLCoordinateSystem] as const) {
    for (const roll of [0, 0.4, -0.3]) {
      const eye = new T.PerspectiveCamera(48, 16 / 9, 0.125, 32000)
      eye.coordinateSystem = system
      eye.position.set(4, 86, 18)
      eye.lookAt(0, 82, 0)
      eye.rotateZ(roll)
      eye.setViewOffset(1280, 720, 100, -34, 1280, 720)
      eye.updateMatrixWorld()
      const world = eye.matrixWorld.clone(),
        projection = eye.projectionMatrix.clone()
      const mirrored = new T.PerspectiveCamera()
      assert.ok(reflectedCamera(eye, mirrored, 82))
      assert.equal(mirrored.coordinateSystem, system)
      assert.equal(mirrored.position.y, 78)
      const near = system === T.WebGPUCoordinateSystem ? 0 : -1
      for (const x of [-2, 0, 2]) {
        for (const y of [82, 84]) {
          const fromEye = new T.Vector3(x, 164 - y, 3).project(eye)
          const fromReflection = new T.Vector3(x, y, 3).project(mirrored)
          assert.ok(Math.abs(fromEye.x + fromReflection.x) < 1e-7)
          assert.ok(Math.abs(fromEye.y - fromReflection.y) < 1e-7)
          assert.equal(fromReflection.z > near, y > 82)
        }
      }
      assert.ok(eye.matrixWorld.equals(world) && eye.projectionMatrix.equals(projection))
      assert.equal(reflectedCamera(eye, mirrored, 86), false)
    }
  }
})

test('fixed-budget mirror and seeded tangent tile are independent of the display and draw clock', () => {
  assert.deepEqual(mirrorSize(1280, 720), [640, 360])
  assert.deepEqual(mirrorSize(2160, 3840), [360, 640])
  assert.deepEqual(mirrorSize(320, 568), [160, 284])
  assert.deepEqual(mirrorSize(1, 1), [1, 1])
  const tile = beadTile(5021),
    data = tile.image.data as Uint8Array
  assert.ok(data.every((x, i) => i % 4 !== 2 || x >= 128))
  assert.deepEqual(data, beadTile(5021).image.data)
  assert.notDeepEqual(data, beadTile(3521).image.data)
  let wet = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] > 127) wet++
  assert.ok(wet > 4500 && wet < 26000)
  tile.dispose()
})
