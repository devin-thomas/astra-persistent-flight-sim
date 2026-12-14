// Bundled only by the loopback lab. No guest URL or production entry point.
import * as T from 'three/webgpu'
import { graphics, release } from '../../src/view/render.ts'
import { air } from '../../src/view/air.ts'
import { projectedHeight, livery, sunVector } from '../../src/view/optics.ts'
import { makeWorld, sound, dream } from '../../src/engine/world.ts'
import { profiles } from '../../src/engine/quality.ts'
import { Flight, original } from '../../src/engine/game.ts'
import { fleet } from '../../src/engine/aircraft.ts'
import { View } from '../../src/view/scene.ts'
import { footprint, outputCost } from './ledger.mjs'

const pack = (canvas) => canvas.toDataURL('image/png').split(',')[1]
window.startRig = async (backend) => {
  const losses = []
  const g = await graphics((why) => losses.push(why), backend === 'webgl2')
  g.mount(document.body)
  g.resize(1)
  const r = g.renderer
  const settings = {
    neutral: T.NeutralToneMapping,
    aces: T.ACESFilmicToneMapping,
    agx: T.AgXToneMapping,
    raw: T.NoToneMapping,
  }
  const reference = makeWorld(sound),
    atmo = air(reference, profiles.balanced)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.15, 32000)
  scene.add(atmo.group)
  scene.environmentNode = atmo.rig.probe
  scene.fogNode = atmo.rig.haze
  const mat = (name, color) => livery(color, name)
  const put = (name, m, geometry, x, y, z) => {
    const obj = new T.Mesh(geometry, m)
    obj.name = name
    obj.position.set(x, y, z)
    obj.castShadow = true
    obj.receiveShadow = true
    scene.add(obj)
    return obj
  }
  const brick = (name, m, x, y, z, sx, sy, sz) => put(name, m, new T.BoxGeometry(sx, sy, sz), x, y, z)
  const plain = (color) => new T.MeshBasicMaterial({ color, fog: false })
  const pad = brick('pavement', mat('asphalt', '#555e64'), 0, -0.1, 0, 52, 0.2, 22)
  const ruler = brick('one metre', plain('#ff00bd'), 0, 0.5, 0, 0.065, 1, 0.001)
  const chips = [0, 16, 32, 64, 96, 128, 160, 192, 224, 240, 255]
  for (const [i, c] of chips.entries()) {
    const v = (c << 16) + (c << 8) + c
    brick('ramp ' + c, plain(v), (i - 5) * 0.74, 2.33, 0, 0.74, 0.56, 0.001)
  }
  const sphere = new T.SphereGeometry(0.51, 48, 26)
  for (const [x, name, color] of [
    [-3.63, 'rubber', '#242527'],
    [-2.41, 'nickel', '#e1e4e6'],
    [-1.19, 'skin', '#f4f3ec'],
    [1.18, 'glass', '#234054'],
    [2.42, 'rock', '#5c534b'],
    [3.62, 'leaf', '#3c5833'],
  ]) {
    put(name, mat(name, color), sphere, x, 0.52, 0)
  }
  const neutral = brick('neutral grey', mat('asphalt', '#767676'), 0.48, 0.53, 0.01, 0.55, 1, 0.12)
  const wing = brick('test airfoil', mat('skin', '#f0efec'), -2, 1.43, 0, 3.78, 0.2, 1.4)
  wing.rotation.x = 0.16
  brick('painted stripe', mat('accent', '#c41d42'), -3, 1.435, 0, 0.34, 0.21, 1.42).rotation.x = 0.16
  const ring = put(
    'lift ring segment',
    mat('accent', '#b565ed'),
    new T.TorusGeometry(1.65, 0.083, 16, 62, Math.PI * 0.8),
    2.55,
    0.18,
    0,
  )
  ring.rotation.z = 0.28
  const turn = ({
    elevation = 22,
    azimuth = 26,
    storm = 0,
    y = 0,
    curve = 'neutral',
    yaw = 0,
    exposure = 1.02,
    depth = 10,
    light = true,
  }) => {
    r.toneMapping = settings[curve]
    r.toneMappingExposure = exposure
    camera.position.set(depth * Math.sin(yaw), 0.5 + y, depth * Math.cos(yaw))
    camera.lookAt(0, 0.5 + y, 0)
    atmo.rig.state.sun.copy(sunVector(azimuth, elevation))
    atmo.animate(camera, 0, storm, new T.Vector3(0, 0, 0))
    atmo.key.visible = light
    r.render(scene, camera)
    const expected = projectedHeight(1, depth, innerHeight, 40)
    const samples = chips.map((n, i) => ({
      n,
      x: Math.round(innerWidth / 2 + (i - 5) * 0.74 * expected),
      y: Math.round(innerHeight / 2 - 1.83 * expected),
    }))
    const lightDir = atmo.key.position.clone().sub(atmo.key.target.position).normalize()
    const angle = (lightDir.angleTo(atmo.rig.sun.value) * 180) / Math.PI
    return { png: pack(g.canvas), expected, samples, angle, output: outputCost(g), losses }
  }
  const measure = async (cycles) => {
    const rows = []
    let prev, flight
    for (let i = 0; i < cycles; i++) {
      const profile = ['economy', 'balanced', 'enhanced', 'extreme'][i % 4]
      const f = new Flight({
        ...original,
        aircraft: fleet[['prop', 'halo', 'glider', 'jet'][i % 4]],
        world: [sound, dream][i % 2],
      })
      const v = new View(g, f, profiles[profile])
      const peak = footprint(prev ? [prev, v] : [v])
      prev?.release()
      flight?.release()
      v.draw(false, 0)
      if (g.device) await g.device.queue.onSubmittedWorkDone()
      else g.canvas.getContext('webgl2').finish()
      const resident = footprint([v])
      rows.push({
        profile,
        peak: peak.bytes,
        resident: resident.bytes,
        materials: resident.materials,
        meshes: resident.meshes,
        geometries: resident.geometries,
        textures: resident.textures,
        targets: resident.targets,
        output: outputCost(g),
        renderer: { ...r.info.memory },
      })
      prev = v
      flight = f
    }
    prev?.release()
    flight?.release()
    return { rows, losses }
  }
  window.lab = {
    turn,
    measure,
    dispose: async () => {
      release(scene)
      reference.release()
      await g.dispose()
    },
  }
  return { backend: g.backend, type: r.getOutputBufferType(), samples: r.samples }
}
