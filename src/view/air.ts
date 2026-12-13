import * as T from 'three/webgpu'
import { random, clamp } from '../engine/random.ts'
import type { World } from '../engine/world.ts'
import type { Density } from './scenery.ts'
function paint(seed: number, sun = false) {
  const image = document.createElement('canvas')
  image.width = 512
  image.height = 256
  const c = image.getContext('2d')!,
    rng = random(seed)
  if (sun) {
    c.scale(2, 1)
    const glow = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [stop, alpha] of [
      [0, 1],
      [0.126, 1],
      [0.132, 0.62],
      [0.38, 0.24],
      [1, 0],
    ])
      glow.addColorStop(stop, 'rgba(255,252,221,' + alpha + ')')
    c.fillStyle = glow
    c.fillRect(0, 0, 256, 256)
  } else {
    for (let i = 0; i < 125; i++) {
      const x = 48 + 416 * rng(),
        falloff = Math.sin((Math.PI * (x - 42)) / 428)
      const r = 12 + falloff * (17 + rng() * 28),
        y = 174 - rng() * 81 * falloff + Math.sin(x * 0.04) * 5
      const wave = c.createRadialGradient(x, y, 0, x, y, r)
      wave.addColorStop(0, 'rgba(255,255,255,.53)')
      wave.addColorStop(0.65, 'rgba(248,254,255,.27)')
      wave.addColorStop(1, 'rgba(226,245,255,0)')
      c.fillStyle = wave
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
    c.globalCompositeOperation = 'source-atop'
    const g = c.createLinearGradient(0, 54, 0, 193)
    g.addColorStop(0, '#fffef1')
    g.addColorStop(0.58, '#f1f8f7')
    g.addColorStop(1, '#a9c9e3')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 256)
  }
  const t = new T.CanvasTexture(image)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function air(w: World, density: Density) {
  const group = new T.Group(),
    magic = w.config.kind === 'dream',
    r = random(w.config.seed)
  const geometry = new T.SphereGeometry(24500, 32, 58)
  const colors = []
  const p = geometry.getAttribute('position'),
    zenith = new T.Color(magic ? '#150f4c' : '#0a5aa0'),
    horizon = new T.Color(magic ? '#ffa5d7' : '#fff7db')
  const middle = new T.Color(magic ? '#6948ae' : '#63b8ed')
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / 24500)
    const c = horizon
      .clone()
      .lerp(middle, Math.min(1, Math.pow(t * 4.2, 0.63)))
      .lerp(zenith, Math.min(1, t * 1.36))
    colors.push(c.r, c.g, c.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const sky = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }),
  )
  sky.renderOrder = -30
  group.add(sky)
  const sun = new T.Sprite(
    new T.SpriteMaterial({ map: paint(15, true), transparent: true, depthWrite: false, fog: false }),
  )
  sun.scale.setScalar(14900)
  sun.position.set(6280, 2760, -13200)
  group.add(sun)
  const cloudGroup = new T.Group()
  group.add(cloudGroup)
  const maps = [paint(670), paint(182), paint(12)]
  const clouds = []
  for (let i = 0; i < density.clouds; i++) {
    const dist = 2400 + Math.pow(r(), 0.7) * 12400,
      angle = r() * Math.PI * 2
    const material = new T.SpriteMaterial({
      map: maps[i % 3],
      depthWrite: false,
      transparent: true,
      fog: false,
      opacity: 0.55 + r() * 0.42,
      color: magic ? '#eeb9fe' : '#ffffff',
    })
    const cloud = new T.Sprite(material)
    const size = dist * (0.23 + 0.45 * r())
    cloud.scale.set(size, size * (0.23 + r() * 0.3), 1)
    cloud.position.set(Math.sin(angle) * dist, 700 + r() ** 2 * 2700, Math.cos(angle) * dist)
    clouds.push(cloud)
    cloudGroup.add(cloud)
  }
  const key = new T.DirectionalLight('#fff5de', 2.54)
  key.position.set(-4, 8, -1)
  const dome = new T.HemisphereLight(magic ? '#ffcbff' : '#d6eeff', magic ? '#523169' : '#87b1cf', 1.88)
  group.add(key, dome, key.target)
  const fog = new T.FogExp2(magic ? '#dbb4ea' : '#b5d5e6', 0.000133)
  return {
    group,
    fog,
    animate(camera: T.Camera, t: number, storm = 0) {
      group.position.copy(camera.position)
      group.position.y *= 0.1
      cloudGroup.rotation.y = t * 0.0017
      sky.material.color.setScalar(1 - storm * 0.44)
      key.intensity = 2.54 - storm * 1.8
      sun.material.opacity = 1 - clamp(storm * 1.33, 0, 1)
      dome.intensity = 1.88 - storm * 0.7
      fog.density = ((1 + storm * 2.85) * 1.04) / density.range
      cloudGroup.position.y = -565 * storm
    },
  }
}
