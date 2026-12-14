// S07/S08/S17/S19. The diagnostic material passes reuse the actual articulated
// meshes. The indirect plate deliberately removes all direct lights; it is
// the analytic sky probe, not an HDRI, screen reflection or ray tracer.
import * as T from 'three/webgpu'
import { aircraftModel } from '../../src/view/model.ts'
import { graphics, release } from '../../src/view/render.ts'
import { air } from '../../src/view/air.ts'
import { View } from '../../src/view/scene.ts'
import { sunVector } from '../../src/view/optics.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { profiles } from '../../src/engine/quality.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { makeWorld, sound } from '../../src/engine/world.ts'
import { worldAt } from '../../src/providers/airports.ts'
window.launch = async (backend, { profile }) => {
  const failures = []
  const g = await graphics((e) => failures.push(e), backend === 'webgl2')
  g.mount(document.body)
  const density = profiles[profile]
  const scene = new T.Scene(),
    world = makeWorld(sound),
    lights = air(world, density)
  g.resize(density.scale)
  scene.add(lights.group)
  lights.rig.setting.value = 0
  for (const o of lights.group.children) if (o.isMesh) o.visible = false
  const cam = new T.PerspectiveCamera(39, innerWidth / innerHeight, 0.17, 32000)
  const neutral = new T.Color('#767676'),
    black = new T.Color(0)
  const normal = new T.MeshNormalMaterial()
  const white = new T.MeshBasicMaterial({ color: 0xffffff })
  const r = g.renderer
  const mapping = r.toneMapping
  const snap = () => g.canvas.toDataURL('image/png').split(',')[1]
  let previous = '',
    mesh,
    flight,
    view
  const clear = () => {
    if (mesh) release(mesh.body)
    mesh = undefined
    view?.release()
    view = undefined
    flight?.release()
    flight = undefined
    previous = ''
  }
  function craft({ id, accent, azimuth, elevation, angle, pitch, mode }) {
    const code = id + '-' + (accent ?? 'factory')
    if (previous !== code) {
      clear()
      previous = code
      const spec = { ...fleet[id], accent: accent ?? fleet[id].accent }
      flight = new Flight({ ...original, aircraft: spec, start: 'runway' })
      mesh = aircraftModel(spec, density.resolution < 100)
      mesh.animate(0, 0, 0, flight.state, 0)
      scene.add(mesh.body)
    }
    const model = mesh.body
    const distance = id === 'glider' ? 23 : 15
    cam.position
      .set(Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), Math.cos(angle) * Math.cos(pitch))
      .multiplyScalar(distance)
    cam.lookAt(0, 0, 0)
    lights.rig.state.sun.copy(sunVector(azimuth, elevation))
    lights.animate(cam, 0)
    const indirect = mode === 'probe',
      raw = mode === 'normals' || mode === 'roughness' || mode === 'outline'
    scene.environmentNode = raw ? null : lights.rig.probe
    for (const o of lights.group.children) if (o.isLight) o.visible = !indirect && !raw
    scene.background = raw || indirect ? black : neutral
    r.toneMapping = raw ? T.NoToneMapping : mapping
    r.outputColorSpace = raw ? T.LinearSRGBColorSpace : T.SRGBColorSpace
    const copies = [],
      roughness = []
    model.traverse((o) => {
      if (!o.isMesh) return
      const m = o.material
      if (!raw) return
      copies.push([o, m])
      if (mode === 'roughness') {
        const value = m.roughness ?? 1
        const debug = new T.MeshBasicMaterial({
          color: new T.Color(value, value, value),
          map: m.roughnessMap ?? null,
        })
        roughness.push(debug)
        o.material = debug
      } else o.material = mode === 'normals' ? normal : white
    })
    const w = window.countWork()
    r.render(scene, cam)
    const png = snap()
    for (const [o, m] of copies) o.material = m
    for (const m of roughness) m.dispose()
    return { png, failures, w }
  }
  function place({ key, agl, relief, seed = 1773, frame = 240, angle = 0.65 }) {
    const code = 'apron-' + [key, agl, seed, relief].join('-')
    if (previous !== code) {
      clear()
      previous = code
      const cfg =
        key === 'sound'
          ? { ...sound, seed, relief: relief ?? sound.relief }
          : key === 'coordinates'
            ? {
                ...sound,
                kind: 'earth',
                center: { lat: 46.14, lon: 9.55 },
                elevation: 10,
                runway: { ...sound.runway, name: 'Virtual strip' },
              }
            : worldAt(key)
      flight = new Flight({
        ...original,
        world: cfg,
        departure: {
          x: agl > 600 ? 445 : 62,
          y: cfg.elevation + agl,
          z: agl > 600 ? 1005 : 350,
          heading: 0,
          start: 'air',
        },
      })
      view = new View(g, flight, density)
    }
    const s = flight.state
    while (s.tick < frame && s.phase !== 'crashed') flight.advance()
    view.mode = 'orbit'
    view.pose = { azimuth: -0.89, elevation: angle, distance: 19, fov: 51 }
    r.toneMapping = mapping
    r.outputColorSpace = T.SRGBColorSpace
    const w = window.countWork()
    view.draw(false, 0, true)
    const png = snap()
    return {
      png,
      w,
      failures,
      state: s,
      place: flight.setup.world.runway.name,
      kind: flight.setup.world.kind,
      seed: flight.setup.world.seed,
    }
  }
  window.lab = {
    craft,
    place,
    async dispose() {
      clear()
      release(scene)
      normal.dispose()
      white.dispose()
      world.release()
      await g.dispose()
    },
  }
  return { backend: g.backend, profile }
}
