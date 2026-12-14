// S05/S06/S17. Work with the same sampled nodes as the actual sky, ground
// and channel. Render linear masks without display transfer; restore the
// production output transform for the sun and material beauty views.
import * as T from 'three/webgpu'
import { vec3 } from 'three/tsl'
import { graphics, release } from '../../src/view/render.ts'
import { sunVector, transmittance } from '../../src/view/optics.ts'
import { profiles } from '../../src/engine/quality.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { View } from '../../src/view/scene.ts'
import { strata } from '../../src/view/surfaces.ts'
window.launch = async (backend, { profile }) => {
  const errors = []
  const g = await graphics((e) => errors.push(e), backend === 'webgl2')
  g.mount(document.body)
  const r = g.renderer,
    f = new Flight({ ...original, departure: { x: 0, y: 340, z: 1600, heading: 0, start: 'air' } })
  const v = new View(g, f, profiles[profile])
  const env = v.environment,
    rig = env.rig
  const sky = new T.Scene(),
    wedge = new T.Scene()
  const screen = new T.PerspectiveCamera(14, innerWidth / innerHeight, 0.1, 32000)
  const chip = new T.Mesh(new T.PlaneGeometry(0.052, 0.052), new T.MeshBasicMaterial({ color: 0 }))
  wedge.fogNode = rig.haze
  const white = new T.Mesh(chip.geometry, new T.MeshBasicMaterial({ color: 0xffffff }))
  wedge.add(chip, white)
  const normal = r.toneMapping
  function linear(on) {
    r.toneMapping = on ? T.NoToneMapping : normal
    r.outputColorSpace = on ? T.LinearSRGBColorSpace : T.SRGBColorSpace
  }
  const snap = () => g.canvas.toDataURL('image/png').split(',')[1]
  const solo = env.sky.clone()
  solo.position.copy(screen.position)
  sky.add(solo)
  function sun({ az, el, alt, origin }) {
    linear(false)
    rig.setting.value = 0
    const ray = sunVector(az, el)
    screen.position.set(18, alt, 229)
    Object.assign(f.world.origin, { x: origin, y: 0, z: -origin })
    rig.state.sun.copy(ray)
    screen.lookAt(screen.position.clone().add(ray))
    screen.rotateY(0.051)
    env.animate(screen, 0, 0, screen.position)
    solo.position.copy(screen.position)
    r.render(sky, screen)
    const pixel = screen.position.clone().addScaledVector(ray, 1000).project(screen)
    const predicted = [(pixel.x * 0.5 + 0.5) * g.canvas.width, (0.5 - pixel.y * 0.5) * g.canvas.height]
    const actual = env.key.position.clone().sub(env.key.target.position).normalize()
    return {
      png: snap(),
      predicted,
      angular: (ray.angleTo(actual) * 180) / Math.PI,
      minimumFocalPx: g.canvas.height / 2 / Math.tan((screen.fov * Math.PI) / 360),
      errors,
    }
  }
  function cards({ depth, y, storm }) {
    linear(true)
    screen.position.set(0, y, 0)
    screen.lookAt(0, y, -100)
    rig.setting.value = 0
    env.animate(screen, 0, storm, screen.position)
    // Two constant, separate materials in one pass. This avoids
    // assumptions about updates to a shared uniform within one frame.
    const offset = 0.031
    for (const [index, card] of [chip, white].entries()) {
      card.position.set((2 * index - 1) * offset * depth, y, -depth)
      card.scale.setScalar(depth)
    }
    r.render(wedge, screen)
    const capture = snap()
    const shift = (offset * g.canvas.height * 0.5) / Math.tan((screen.fov * Math.PI) / 360)
    return {
      capture,
      shift,
      expected: transmittance(
        Math.hypot(depth, offset * depth),
        y,
        y,
        rig.state.extinction * (1 + storm * 3.35),
      ),
      errors,
    }
  }
  let weights
  const discarded = strata(rig, f.world, profile === 'economy', undefined, undefined, (x) => (weights = x))
  discarded.dispose()
  const s = v.terrain.sea.channels
  const signals = {
    normal: s.n.mul(0.5).add(0.5),
    depth: vec3(s.depth.div(48).clamp(0, 1)),
    fresnel: vec3(s.fresnel),
    transmittance: vec3(s.through),
    reflection: s.reflected,
    foam: vec3(s.foam),
    bathymetry: s.bottom,
    whitecaps: vec3(s.foam, s.depth.div(20).clamp(0, 1), s.through),
    cover: weights,
  }
  const basis = rig.state.sun.clone()
  function plate({ mode, offset = 0, flightTick = 240, angle = 0.31, x = 0, runway = false }) {
    linear(mode !== 'beauty')
    f.state.tick = flightTick
    f.state.x = x
    f.state.y = runway ? 210 : 340
    f.state.z = runway ? 420 : 1600
    rig.state.sun.copy(basis)
    rig.setting.value = 1
    v.mode = 'orbit'
    v.pose = { azimuth: offset, elevation: angle, distance: 24, fov: 51 }
    const changed = []
    const material = new T.MeshBasicNodeMaterial({ fog: false })
    const swap = (ob, k, val) => {
      changed.push([ob, k, ob[k]])
      ob[k] = val
    }
    if (mode !== 'beauty') material.colorNode = signals[mode]
    const w = window.countWork()
    v.draw(false, 0, true, 0, undefined, 0, () => {
      swap(v.plane.body, 'visible', false)
      if (mode === 'beauty') return
      for (const o of [v.environment.group, v.world]) swap(o, 'visible', false)
      swap(v.scene, 'background', new T.Color(0))
      v.terrain.group.traverse((o) => {
        if (!o.isMesh) return
        if (o.name === 'ground' || o.name === 'water') {
          if ((o.name === 'ground') === (mode === 'cover')) swap(o, 'material', material)
          else swap(o, 'material', black)
        } else swap(o, 'visible', false)
      })
    })
    const png = snap()
    for (const [o, k, before] of changed) o[k] = before
    material.dispose()
    return { png, errors, origin: { ...f.world.origin }, work: w }
  }
  const black = new T.MeshBasicMaterial({ color: 0, fog: false })
  window.lab = {
    sun,
    cards,
    plate,
    async dispose() {
      sky.remove(solo)
      release(wedge)
      black.dispose()
      v.release()
      f.release()
      await g.dispose()
    },
  }
  return { backend: g.backend, profile, channels: Object.keys(signals) }
}
