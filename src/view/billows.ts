import * as T from 'three/webgpu'
import { attribute, texture, uv, vec2, vec3, mix, float } from 'three/tsl'
import { random, smooth, clamp } from '../engine/random.ts'
import type { World } from '../engine/world.ts'
import { fieldBytes } from './grain.ts'
import { weatherPhase, weatherPeriod, bankBytes } from './weather.ts'
import type { LightRig } from './sky.ts'

// Four procedurally eroded cloud columns at middistance. The silhouette
// comes from the union of rising lobes. RGB stores horizontal slope,
// diffuse vertical response and a silver edge, not pre-lit artwork.
let baked: Uint8Array | undefined
const W = 512,
  H = 256
function envelope() {
  if (baked) return baked
  const f = fieldBytes(),
    data = new Uint8Array(W * H * 4)
  const byte = (x: number) => Math.round(clamp(x, 0, 1) * 255)
  const noise = (x: number, y: number, c: number) => f[4 * ((x & 511) + 512 * (y & 511)) + c] / 255 - 0.5
  for (let tile = 0; tile < 4; tile++) {
    const rand = random(4271 + tile * 37),
      ox = 256 * (tile % 2),
      oy = 128 * Math.floor(tile / 2)
    const mound = Array.from({ length: 26 }, (_, i) => {
      const x = 36 + rand() * 184
      const central = 1 - Math.abs((x - 128) / 105)
      const h = 11 + central * (tile === 0 ? 26 : 48) * rand()
      const w = 14 + rand() * 20
      return { x, y: 27 + h * 0.65, w: Math.min(w, x * 0.82, (256 - x) * 0.8), h: h * (i < 5 ? 0.83 : 1) }
    })
    const volume = new Float32Array(256 * 128)
    for (let y = 1; y < 127; y++)
      for (let x = 1; x < 255; x++) {
        const a = 9 * noise(x + ox, y + oy, 2) + 4 * noise(x * 3, y * 4, 3)
        const b =
          15 * noise(y + oy * 2, x + ox, 2) + 7 * noise(x * 3 + 91, y * 3, 2) + 4 * noise(y * 5, x * 5, 3)
        const X = x + a,
          Y = y + b
        let r = 0
        for (const m of mound) {
          const local = 1 - ((X - m.x) / m.w) ** 2 - ((Y - m.y) / m.h) ** 2
          if (local > 0) r = Math.max(r, local * m.w)
        }
        volume[y * 256 + x] =
          Math.sqrt(r * 0.031) *
          Math.min(smooth(4, 27, Y), smooth(0, 21, x), smooth(0, 20, 255 - x), smooth(0, 22, 127 - y))
      }
    for (let y = 1; y < 127; y++)
      for (let x = 1; x < 255; x++) {
        const i = 256 * y + x,
          k = 4 * (x + ox + (y + oy) * W)
        const base = volume[i]
        const dx = (volume[i - 1] - volume[i + 1]) * 1.3
        const dy = (volume[i - 256] - volume[i + 256]) * 0.84
        const grit = noise(3 * x, 3 * y + oy, 3)
        const plume = 0.116 + y * 0.0091 + 0.19 * dy + 0.16 * grit - 0.112 * base
        data[k] = byte(0.5 + dx)
        data[k + 1] = byte(plume)
        data[k + 2] = byte(1 - smooth(0.08, 0.57, base))
        data[k + 3] = byte(smooth(0.008, 0.55, base) * (0.83 + (0.14 * y) / 108 + 0.17 * grit))
      }
  }
  baked = data
  return data
}
type Cloud = { x: number; z: number; w: number; h: number; tile: number; strength: number; salt: number }
function seeds(w: World) {
  const f = bankBytes()
  const cols: Cloud[] = []
  const phase = weatherPhase(w.config.seed)
  const rng = random(w.config.seed + 9337)
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 8; i++) {
      // Actual local maxima, so drift and the projected light use the same
      // field. Rank by mass, never by distance-to-camera.
      let n = 0,
        x = 0,
        z = 0
      for (let y = 8; y < 56; y += 4)
        for (let a = 8; a < 56; a += 4) {
          const u = i * 64 + a,
            v = j * 64 + y
          const d = f[4 * (v * 512 + u)] / 255
          if (d > n) {
            n = d
            x = u
            z = v
          }
        }
      if (n < 0.515) continue
      const height = 384 + rng() * 458 + Math.max(0, n - 0.78) * 420
      cols.push({
        x: (x + 0.5) * 18 + phase.x,
        z: (z + 0.5) * 18 + phase.y,
        w: 1350 + rng() * 1253,
        h: height,
        tile: Math.floor(rng() * 4),
        strength: n,
        salt: rng(),
      })
    }
  return cols.sort((a, b) => b.strength - a.strength)
}
export function billows(w: World, rig: LightRig, limit: number) {
  const atlas = new T.DataTexture(envelope(), W, H)
  atlas.name = 'cumulus/gradient'
  atlas.generateMipmaps = true
  atlas.minFilter = T.LinearMipmapLinearFilter
  atlas.magFilter = T.LinearFilter
  atlas.needsUpdate = true
  const quad = new T.PlaneGeometry(1, 1)
  const cols = seeds(w).slice(0, Math.min(34, Math.max(14, Math.floor(limit * 0.95))))
  const maximum = cols.length * 4
  const coeff = new T.InstancedBufferAttribute(new Float32Array(maximum * 4), 4)
  quad.setAttribute('cloudCoefficients', coeff.setUsage(T.DynamicDrawUsage))
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })
  mat.name = 'advected columns'
  const weights = attribute('cloudCoefficients', 'vec4')
  const pos = uv().mul(0.492).add(weights.xy).add(0.004)
  const v = texture(atlas, pos)
  const dark = mix(vec3(0.187, 0.26, 0.351), vec3(0.104, 0.129, 0.174), rig.storm)
  const light = mix(rig.keyColor.mul(1.48), vec3(0.553, 0.6, 0.651), rig.storm)
  const facing = v.r.sub(0.5).mul(weights.z).mul(0.69)
  const shade = v.g.add(facing).add(v.b.mul(0.19)).clamp(0.02, 1.3)
  mat.colorNode = mix(dark, light, shade)
  mat.opacityNode = v.a.mul(weights.w).mul(rig.setting)
  const body = new T.InstancedMesh(quad, mat, maximum)
  body.frustumCulled = false
  body.name = 'wind columns'
  body.userData.ownedTextures = [atlas]
  body.instanceMatrix.setUsage(T.DynamicDrawUsage)
  body.renderOrder = -11
  const m = new T.Matrix4(),
    p = new T.Vector3(),
    scale = new T.Vector3(),
    q = new T.Quaternion(),
    yAxis = new T.Vector3(0, 1, 0)
  function update(camera: T.Camera) {
    const entities: { c: Cloud; x: number; z: number; dist: number; amount: number }[] = []
    const eye = camera.position
    const alt = eye.y - rig.cloudBase.value
    const lift = 1 - smooth(80, 1160, alt)
    if (!lift) {
      body.visible = false
      return
    }
    for (const c of cols) {
      const dx = c.x + rig.wind.value.x - w.origin.x - eye.x,
        dz = c.z + rig.wind.value.y - w.origin.z - eye.z
      const baseX = dx - weatherPeriod * Math.ceil(dx / weatherPeriod),
        baseZ = dz - weatherPeriod * Math.ceil(dz / weatherPeriod)
      // Two copies on each axis cross the fade symmetrically. No modulo
      // hand-off inside the 8.3 km visible disc.
      for (let k = 0; k < 4; k++) {
        const x = baseX + (k % 2) * weatherPeriod,
          z = baseZ + (k >> 1) * weatherPeriod
        const dist = Math.hypot(x, z)
        if (dist < 980 || dist > 8300) continue
        const amount =
          smooth(980, 2350, dist) *
          (1 - smooth(3640, 8300, dist)) *
          lift *
          (0.31 + 0.63 * smooth(0.54, 0.8, c.strength))
        if (amount > 0.006) entities.push({ c, x, z, dist, amount })
      }
    }
    entities.sort((a, b) => b.dist - a.dist)
    for (const [i, { c, x, z, dist, amount }] of entities.entries()) {
      const y = rig.cloudBase.value + c.h * (0.24 + c.salt * 0.15)
      p.set(eye.x + x, y, eye.z + z)
      scale.set(c.w, c.h, 1)
      q.setFromAxisAngle(yAxis, Math.atan2(-x, -z))
      const side = (rig.state.sun.z * x - rig.state.sun.x * z) / dist
      body.setMatrixAt(i, m.compose(p, q, scale))
      coeff.setXYZW(i, (c.tile % 2) * 0.5, Math.floor(c.tile / 2) * 0.5, side, amount)
    }
    body.visible = entities.length > 0
    body.count = entities.length
    coeff.needsUpdate = true
    body.instanceMatrix.needsUpdate = true
  }
  return { body, update }
}
