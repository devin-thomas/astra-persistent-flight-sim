import * as T from 'three/webgpu'
import { texture, uv, uniform, vec2, mix, float } from 'three/tsl'
import { clamp, random, smooth } from '../engine/random.ts'
import type { WorldDefinition } from '../engine/world.ts'
import { pavement, gear } from './optics.ts'
import type { carriage } from './undercarriage.ts'
import type { Archetype } from '../engine/aircraft.ts'

// One surface, one depth. Paint and rubber are in the base-colour atlas,
// never duplicate planes above the wheels. Local +Z is the approach end.
export function stripeAt(width: number, length: number, x: number, z: number) {
  const edge = width * 0.5 - Math.abs(x)
  const t = length * 0.5 - Math.abs(z)
  const dash = Math.min(1.52, width * 0.031)
  if (t < 0 || edge < 0) return false
  if (t > 2 && edge < 1.78 && edge > 0.51) return true
  if (t < 12) return false
  if (t <= 39) {
    const slot = Math.abs(x) / (width * 0.096)
    return slot > 0.66 && slot < 4.34 && Math.abs(slot - Math.round(slot)) < 0.322
  }
  if (t > length * 0.09 && t < length * 0.09 + 29 && Math.abs(Math.abs(x) - width * 0.224) < width * 0.047)
    return true
  const centre = length * 0.5 - 52
  const pitch = centre / Math.max(2, Math.round(centre / 58))
  return t > 49 && Math.abs(x) < dash * 0.5 && Math.abs(z) % pitch < 0.51 * pitch
}
function finish(data: Uint8Array, w: number, h: number, srgb = false) {
  const t = new T.DataTexture(data, w, h)
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace
  t.wrapT = t.wrapS = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipMapLinearFilter
  t.magFilter = T.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
function surface(config: WorldDefinition, low: boolean) {
  const { width, length } = config.runway
  const w = low ? 128 : 256,
    h = low ? 1024 : 2048
  const data = new Uint8Array(w * h * 4),
    rng = random(config.seed + 573)
  const wear = Array.from({ length: w }, () => rng())
  for (let j = 0, k = 0; j < h; j++) {
    const z = length * ((j + 0.5) / h - 0.5)
    const touchdown = Math.abs(z) / length
    const brake = smooth(0.17, 0.39, touchdown) * (1 - smooth(0.425, 0.487, touchdown))
    const joint = Math.abs(z % 14) < 0.44 ? 4 : 0
    for (let i = 0; i < w; i++) {
      const x = width * ((i + 0.5) / w - 0.5)
      const marked = stripeAt(width, length, x, z)
      const track = (Math.abs(x) - width * 0.052) / Math.max(1.3, width * 0.055)
      const tyre = brake * Math.exp(-track * track) * (0.37 + wear[i] * 0.88) * 31
      const level =
        (marked ? 241 : 84) +
        rng() * 14 -
        7 -
        joint -
        tyre -
        (marked ? Math.pow(rng(), 13) * 42 : wear[i] * 9 + (i % 57 === 0 ? 6 : 0))
      data[k++] = clamp(level, 0, 255)
      data[k++] = clamp(level + (marked ? 1 : 2), 0, 255)
      data[k++] = clamp(level + (marked ? -12 : 3), 0, 255)
      // Coverage lives in alpha. The opaque material reads RGB and uses
      // this filtered mask for both wet roughness and planar reflectance.
      data[k++] = marked ? 255 : 0
    }
  }
  return finish(data, w, h, true)
}
function aggregate(seed: number) {
  const rng = random(seed + 29)
  const grain = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < grain.length; i += 4) {
    grain[i] = Math.floor(rng() * 256)
    grain[i + 1] = Math.floor(rng() * 256)
    grain[i + 2] = Math.floor(rng() * 256)
    grain[i + 3] = 255
  }
  return finish(grain, 128, 128)
}
export function tarmac(config: WorldDefinition, low: boolean) {
  const { width, length } = config.runway
  const mat = new T.MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.91 })
  const ink = surface(config, low),
    grit = aggregate(config.seed)
  const square = uv().mul(vec2(width, length))
  const fleck = texture(grit, square.div(6)).r
  const spec = texture(grit, square.div(46)).g
  const wet = uniform(0)
  const atlas = texture(ink, uv())
  const sheen = wet.mul(spec.mul(0.49).add(0.73)).clamp(0, 0.95)
  // Painted markings hold diffuse detail in the wet, with less mirror
  // return than the surrounding rubber-polished aggregate.
  const film = atlas.a.mul(-0.72).add(1)
  mat.colorNode = atlas.rgb
    .mul(fleck.mul(0.55).add(0.725))
    .mul(spec.mul(0.22).add(0.89))
    .mul(sheen.mul(-0.318).add(1))
  mat.roughnessNode = mix(float(0.902), spec.mul(0.24).add(0.152), sheen.mul(film))
  const g = new T.PlaneGeometry(width, length)
  g.rotateX(-Math.PI * 0.5)
  const path = new T.Mesh(g, mat)
  path.name = 'runway'
  path.position.y = pavement
  path.receiveShadow = true
  path.userData.ownedTextures = [ink, grit]
  return { path, wet, film }
}

// Extra obscuration within centimetres of a loaded tyre. Direct shadows
// remain visible separately; a lifted wheel never drags this contact spot.
export function tyreContact(id: Archetype, axles: ReturnType<typeof carriage>['axles']) {
  const r = gear[id].radius
  const group = new T.Group()
  const g = new T.PlaneGeometry(3.24 * r, 4.28 * r)
  g.rotateX(-Math.PI * 0.5)
  // A single body height cannot describe which wheel has lifted on
  // rotation. Project each animated axle after strut travel and lean.
  const patches = axles.map(({ tyre }) => {
    const mat = new T.MeshBasicNodeMaterial({
      color: '#19191b',
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    const occlusion = uniform(1)
    const d = uv().sub(0.5).length().mul(2)
    mat.opacityNode = d.oneMinus().max(0).pow(1.46).mul(1.63).clamp(0, 0.955).mul(occlusion)
    const mesh = new T.Mesh(g, mat)
    group.add(mesh)
    return { mesh, tyre, occlusion, clearance: Infinity }
  })
  group.name = 'contact occlusion'
  return {
    group,
    patches,
    update(y: number, heading: number, height: number) {
      group.visible = height < 0.67
      if (!group.visible) return
      for (const patch of patches) {
        const { mesh, tyre, occlusion } = patch
        tyre.getWorldPosition(mesh.position)
        patch.clearance = Math.max(0, mesh.position.y - r - (y + pavement))
        mesh.position.y = y + pavement + 0.001
        mesh.rotation.y = -heading + tyre.rotation.y
        occlusion.value = 1 - smooth(0.001, 0.44, patch.clearance)
        mesh.visible = occlusion.value > 0
      }
    },
  }
}
