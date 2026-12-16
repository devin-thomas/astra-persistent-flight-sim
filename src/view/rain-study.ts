import { slipstream } from './spray.ts'
import { HZ, type State } from '../engine/sim.ts'
import * as T from 'three/webgpu'
import {
  cameraPosition,
  dot,
  mix,
  normalMap,
  normalWorld,
  normalize,
  output,
  positionWorld,
  reflect,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec4,
} from 'three/tsl'
import { clamp, random, smooth } from '../engine/random.ts'
import { runwayFrame } from '../engine/world.ts'
import type { View } from './scene.ts'
import { pavement } from './optics.ts'

export type RainStudy = 'off' | 'runway' | 'glass' | 'both'

// Mirror the camera across the *visible* runway plane, then replace near Z
// with that plane. The oblique projection changes only clip Z, keeping the
// intersection fixed in X/Y. NDC near is 0 on WebGPU and -1 on GL.
// Three's TextureNode expects a top-down render target UV on both.
export function reflectedCamera(eye: T.PerspectiveCamera, reflected: T.PerspectiveCamera, level: number) {
  if (eye.position.y <= level + 0.025) return false
  const axis = new T.Vector3()
  eye.getWorldDirection(axis)
  axis.y *= -1
  reflected.copy(eye, false)
  reflected.position.y = 2 * level - eye.position.y
  reflected.up.set(0, 1, 0).applyQuaternion(eye.quaternion)
  reflected.up.y *= -1
  reflected.lookAt(axis.add(reflected.position))
  reflected.updateMatrixWorld()
  const matrix = reflected.projectionMatrix
  const e = matrix.elements
  e[8] *= -1
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -level - 0.003).applyMatrix4(reflected.matrixWorldInverse)
  const { x, y, z } = plane.normal
  const c = new T.Vector4(x, y, z, plane.constant)
  const q = new T.Vector4(Math.sign(x) || 1, Math.sign(y) || 1, 1, 1).applyMatrix4(
    reflected.projectionMatrixInverse.copy(matrix).invert(),
  )
  const divisor = c.dot(q)
  if (divisor < 1e-5 || !Number.isFinite(divisor)) return false
  const gpu = reflected.coordinateSystem === T.WebGPUCoordinateSystem
  c.multiplyScalar((gpu ? 1 : 2) / divisor)
  e[2] = c.x
  e[6] = c.y
  e[10] = c.z + (gpu ? 0 : 1)
  e[14] = c.w
  reflected.projectionMatrixInverse.copy(matrix).invert()
  return true
}

export function mirrorSize(w: number, h: number) {
  const scale = Math.min(0.5, 640 / Math.max(w, h))
  return [Math.max(1, Math.floor(w * scale)), Math.max(1, Math.floor(h * scale))] as const
}

type Surface = T.Mesh<T.BufferGeometry, T.MeshStandardNodeMaterial>
function wetRunway(view: View) {
  const { g, flight, field } = view,
    renderer = g.renderer
  const path = field.getObjectByName('runway') as Surface
  const stock = path.material,
    film = stock.clone()
  const cam = new T.PerspectiveCamera()
  const target = new T.RenderTarget(...mirrorSize(g.canvas.width, g.canvas.height), {
    type: T.UnsignedByteType,
    samples: 0,
    depthBuffer: true,
    stencilBuffer: false,
  })
  target.texture.name = 'rain / aircraft only'
  film.name = 'rain / local runway'
  const matrix = uniform(new T.Matrix4()),
    fade = uniform(0)
  const clip = matrix.mul(vec4(positionWorld, 1))
  const xy = clip.xy.div(clip.w.max(0.01)).mul(0.5).add(0.5)
  const nearEdge = xy.x.min(xy.y).min(xy.x.oneMinus()).min(xy.y.oneMinus())
  const valid = smoothstep(0.005, 0.047, nearEdge).mul(smoothstep(0.03, 0.45, clip.w))
  const { width, length } = flight.world.config.runway
  const metres = uv().mul(vec2(width, length))
  const rock = texture(view.environment.rig.field, metres.div(7.5))
  const water = texture(view.environment.rig.field, metres.div(23).add(0.7))
  const puddle = smoothstep(0.32, 0.655, water.b.mul(0.76).add(rock.b.mul(0.24)))
  const fleck = rock.rg.sub(0.5).mul(vec2(0.003, 0.013))
  const at = vec2(xy.x, xy.y.oneMinus()).add(fleck)
  const coat = texture(target.texture, at)
  const cos = normalize(cameraPosition.sub(positionWorld)).y.clamp(0, 1)
  const fresnel = cos.oneMinus().pow(5).mul(0.9796).add(0.0204)
  // Replace part of the existing wet appearance only at an aircraft hit.
  // Empty, invalid or out-of-frame portions stay unchanged.
  const weight = fresnel
    .mul(puddle.mul(0.75).add(0.19))
    .mul(fade)
    .mul(valid)
    .mul(field.userData.pavementFilm as T.Node<'float'>)
  film.outputNode = vec4(output.rgb.mul(weight.mul(coat.a).oneMinus()).add(coat.rgb.mul(weight)), output.a)
  // Borrow geometry and material references, never the live shadow light
  // or scene. In particular, changing key.castShadow for another camera can
  // invalidate the main camera's shadow and BRDF program variants.
  const reflection = new T.Scene()
  const sun = new T.DirectionalLight()
  const fill = view.environment.group.children.find((x) => x instanceof T.HemisphereLight)
  if (fill) reflection.add(fill.clone())
  reflection.add(sun, sun.target)
  reflection.environmentNode = view.environment.rig.probe
  reflection.fogNode = view.environment.rig.haze
  const proxies = new Map<T.Mesh, T.Mesh>()
  view.plane.body.traverse((o) => {
    // The authored local airframes use rigid, individually animated meshes.
    if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || o.material.transparent) return
    const proxy = new T.Mesh(o.geometry, o.material)
    proxy.matrixAutoUpdate = false
    proxies.set(o, proxy)
    reflection.add(proxy)
  })
  function draw(eye: T.PerspectiveCamera, wet: number) {
    path.material = stock
    const s = flight.state,
      w = flight.world.config
    const level = w.elevation + pavement
    const { across, along } = runwayFrame(w, s.x, s.z)
    const beyond = Math.max(Math.abs(across) - width * 0.5, Math.abs(along) - length * 0.5)
    const distance = eye.position.distanceTo(view.plane.body.position)
    fade.value =
      (1 - smooth(8, 23, s.y - level)) *
      (1 - smooth(35, 95, distance)) *
      (1 - smooth(8, 34, beyond)) *
      smooth(0, 0.75, wet)
    if (!fade.value || !reflectedCamera(eye, cam, level)) return
    matrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    target.setSize(...mirrorSize(g.canvas.width, g.canvas.height))
    const old = renderer.getRenderTarget(),
      color = renderer.getClearColor(new T.Color()),
      alpha = renderer.getClearAlpha()
    const { key } = view.environment
    sun.position.copy(key.position)
    sun.target.position.copy(key.target.position)
    sun.intensity = key.intensity
    sun.color.copy(key.color)
    view.plane.body.updateWorldMatrix(true, true)
    for (const [source, proxy] of proxies) {
      proxy.visible = source.visible
      for (let p = source.parent; proxy.visible && p; p = p.parent) proxy.visible = p.visible
      proxy.matrix.copy(source.matrixWorld)
      proxy.matrixWorldNeedsUpdate = true
    }
    // Only the opaque local craft. No recursive water, sky, marker, peer,
    // glass, prop veil or second shadow pass.
    try {
      renderer.setClearColor(0, 0)
      renderer.setRenderTarget(target)
      // The pass load operation already clears color and depth on WebGPU.
      if (!renderer.autoClear || !renderer.autoClearColor || !renderer.autoClearDepth) renderer.clear()
      renderer.render(reflection, cam)
      path.material = film
    } finally {
      renderer.setRenderTarget(old)
      renderer.setClearColor(color, alpha)
    }
  }
  return {
    draw,
    dispose() {
      path.material = stock
      film.dispose()
      target.dispose()
      sun.dispose()
      reflection.clear()
      proxies.clear()
    },
  }
}

// A stable UV-space normal/coverage tile, not rain on the user's screen.
// Pinned contact lines produce round beads and a few elongated tracks.
// No draw-clock noise: cameras and replays can inspect the same surface.
export function beadTile(seed: number) {
  const width = 512,
    height = 256
  const data = new Uint8Array(width * height * 4),
    rng = random(seed)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = 128
    data[i + 2] = 255
  }
  for (let k = 0; k < 1530; k++) {
    const x = rng() * width,
      y = rng() * height
    const rx = 0.55 + Math.pow(rng(), 3) * 2.4,
      ry = rx * (0.83 + 0.36 * rng() + (k % 29 === 0 ? 3 : 0))
    for (let j = Math.max(0, Math.floor(y - ry)); j <= Math.min(height - 1, y + ry); j++)
      for (let i = Math.max(0, Math.floor(x - rx)); i <= Math.min(width - 1, x + rx); i++) {
        const dx = (i - x) / rx,
          dy = (j - y) / ry,
          rr = dx * dx + dy * dy
        if (rr >= 1) continue
        const p = (j * width + i) * 4
        const coverage = 1 - smooth(0.68, 1, rr)
        data[p] = 128 + Math.round(114 * dx * coverage)
        data[p + 1] = 128 + Math.round(114 * dy * coverage)
        data[p + 2] = Math.round(128 + 127 * Math.sqrt(1 - rr * 0.82))
        data[p + 3] = Math.round(255 * coverage)
      }
  }
  const t = new T.DataTexture(data, width, height)
  t.name = 'rain / pinned drops'
  t.generateMipmaps = true
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
type Wind = { east: number; north: number }
// Canopy U runs aft. V crosses the crown from port to starboard.
// Bound each rivulet to a short trip, rather than panning the whole glass
// forever. The two layers overlap at zero-opacity wrap points.
export function runoff(s: Pick<State, 'heading' | 'velocity' | 'tick'>, wind: Wind) {
  const flow = slipstream(s, wind)
  return {
    phase: (s.tick % (2 * HZ)) / (2 * HZ),
    aft: clamp(flow.aft * 0.0037, -0.09, 0.24),
    side: clamp(flow.side * 0.0031, -0.08, 0.08),
  }
}
function wetGlass(view: View, moving: boolean) {
  const canopy = view.plane.body.getObjectByName('flight canopy') as Surface
  const stock = canopy.material,
    film = stock.clone()
  const tile = beadTile(5021)
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  const pinned = texture(tile, uv()),
    strength = uniform(0)
  const phase = uniform(0),
    slip = uniform(new T.Vector2())
  const stream = (offset: number) => {
    const age = phase.add(offset).fract()
    // Gravity pulls to either sill. A signed crosswind can push a
    // rivulet over the crown. The sun remains in world space.
    const lateral = uv().y.sub(0.5).mul(0.183).add(slip.y)
    const delta = vec2(slip.x, lateral).mul(age.mul(age).mul(0.39).add(age.mul(0.61)))
    const sample = texture(
      tile,
      uv()
        .mul(vec2(0.74, 0.78))
        .sub(delta)
        .add(offset + 0.19),
    )
    const fade = age.mul(age.oneMinus()).mul(4).pow(2)
    return { sample, fade: fade.mul(0.84) }
  }
  const first = stream(0),
    second = stream(0.5)
  const drops = mix(first.sample, second.sample, second.fade.div(first.fade.add(second.fade).max(0.001)))
  const deposit = moving ? mix(pinned, drops, first.fade.max(second.fade).mul(drops.a).mul(0.93)) : pinned
  const bead = deposit.a.mul(strength)
  const nmap = normalMap(deposit, vec2(strength.mul(0.75)))
  film.name = 'rain / canopy'
  film.normalNode = nmap
  film.roughnessNode = bead.mul(-0.046).add(0.112)
  const incident = normalize(positionWorld.sub(cameraPosition))
  const reflected = reflect(incident, normalWorld)
  const rim = dot(normalWorld, incident.negate()).abs().clamp(0, 1).oneMinus().pow(5)
  const glint = view.environment.rig.waterSky(reflected)
  film.outputNode = vec4(
    mix(output.rgb, glint, bead.mul(rim.mul(0.54).add(0.21))),
    output.a.add(bead.mul(output.a.oneMinus()).mul(0.37)),
  )
  return {
    draw(eye: T.PerspectiveCamera, wet: number, wind: Wind) {
      const filmFlow = runoff(view.flight.state, wind)
      phase.value = filmFlow.phase
      slip.value.set(filmFlow.aft, filmFlow.side)
      const distance = eye.position.distanceTo(view.plane.body.position)
      strength.value =
        clamp(wet * 1.45, 0, 1) *
        (1 - smooth(18, 42, distance)) *
        (1 - smooth(21, 90, view.flight.state.speed))
      canopy.material = strength.value > 0 ? film : stock
    },
    dispose() {
      canopy.material = stock
      film.dispose()
      tile.dispose()
    },
  }
}

export function rainStudy(view: View, mode: Exclude<RainStudy, 'off'>, moving: boolean) {
  const runway = mode === 'glass' ? null : wetRunway(view)
  const glass = mode === 'runway' ? null : wetGlass(view, moving)
  return {
    mode,
    moving,
    draw(eye: T.PerspectiveCamera, wet: number, wind: Wind) {
      glass?.draw(eye, wet, wind)
      runway?.draw(eye, wet)
    },
    dispose() {
      runway?.dispose()
      glass?.dispose()
    },
  }
}
