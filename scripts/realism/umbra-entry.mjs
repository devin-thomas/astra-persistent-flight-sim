// Ground-truth an actual caster/receiver pair under the same directional
// map, texel snapping, bias and PCF footprint used for flight. The camera
// watches the predicted patch, not the sphere. Difference isolates the map.
import * as T from 'three/webgpu'
import { graphics, release } from '../../src/view/render.ts'
import { profiles } from '../../src/engine/quality.ts'
import { makeWorld, sound } from '../../src/engine/world.ts'
import { air } from '../../src/view/air.ts'
import { sunVector } from '../../src/view/optics.ts'
window.launch = async (backend, { profile }) => {
  const failures = [],
    g = await graphics((why) => failures.push(why), backend === 'webgl2')
  g.mount(document.body)
  g.resize(1)
  const world = makeWorld(sound),
    env = air(world, profiles[profile]),
    scene = new T.Scene(),
    W = 8,
    H = (W * innerHeight) / innerWidth
  const camera = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 0.1, 24)
  camera.up.set(0, 0, -1)
  const test = new T.Mesh(new T.SphereGeometry(0.35, 40, 28), new T.MeshLambertMaterial())
  test.castShadow = true
  const ground = new T.Mesh(new T.PlaneGeometry(32, 32), new T.MeshLambertMaterial({ color: 0xa8a8a8 }))
  ground.receiveShadow = true
  scene.add(env.group, test, ground)
  env.rig.setting.value = 0
  for (const o of env.group.children) if (o.isMesh) o.visible = false
  const r = g.renderer
  r.toneMapping = T.NoToneMapping
  r.outputColorSpace = T.LinearSRGBColorSpace
  const snap = () => g.canvas.toDataURL('image/png').split(',')[1]
  function cast({ azimuth, elevation, height, slope, origin }) {
    const s = sunVector(azimuth, elevation)
    env.rig.state.sun.copy(s)
    // The same absolute position represented through two local origins.
    Object.assign(world.origin, { x: origin, y: 0, z: -origin })
    const focus = new T.Vector3(479.5 - origin, height, -384.2 + origin)
    test.position.copy(focus)
    const distance = height / (s.y - slope * s.x)
    const hit = focus.clone().addScaledVector(s, -distance)
    ground.position.copy(hit)
    ground.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(-slope, 1, 0).normalize())
    camera.position.set(hit.x, hit.y + 3, hit.z)
    camera.lookAt(hit)
    env.animate(camera, 0, 0, focus, height)
    const sh = env.key.shadow
    const work = window.countWork()
    r.render(scene, camera)
    const dark = snap()
    sh.intensity = 0
    const unshadowed = window.countWork()
    r.render(scene, camera)
    const clear = snap()
    const texel = (sh.camera.right - sh.camera.left) / sh.mapSize.x
    return {
      dark,
      clear,
      work,
      unshadowed,
      sunlight: s.toArray(),
      metresPerPixel: W / g.canvas.width,
      offset: hit.sub(focus).toArray(),
      texel,
      normalBias: sh.normalBias,
      depthBias: sh.bias,
      size: sh.mapSize.toArray(),
      failures,
    }
  }
  window.lab = {
    cast,
    async dispose() {
      release(scene)
      world.release()
      await g.dispose()
    },
  }
  return { profile, backend: g.backend }
}
