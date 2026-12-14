import * as T from 'three/webgpu'
import { type Runtime } from '../app/runtime.ts'
import { release } from '../view/render.ts'
import { mesh, rod } from '../view/model.ts'
import { atlasField, dreamRings, quakeField, forceReadout } from './fields.ts'
import { random, clamp } from '../engine/random.ts'
import { HZ } from '../engine/sim.ts'

function tag(text: string, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 80
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#06172ad5'
  ctx.fillRect(0, 0, 640, 80)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 9, 80)
  ctx.font = 'bold 28px monospace'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 24, 40, 596)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }),
  )
  sprite.renderOrder = 20
  return sprite
}
export class Sculpture {
  root = new T.Group()
  updates: ((t: number) => void)[] = []
  key = ''
  lastFlight?: Runtime['flight']
  lastView?: Runtime['view']
  lastData?: Runtime['data']
  clear() {
    release(this.root)
    this.updates = []
    this.lastView = undefined
  }
  paint(rt: Runtime) {
    const key = JSON.stringify([rt.registry.snapshot(), rt.showersAt, !!rt.playback, rt.reduced])
    if (
      this.lastView !== rt.view ||
      this.lastFlight !== rt.flight ||
      this.key !== key ||
      this.lastData !== rt.data
    ) {
      this.clear()
      this.root = new T.Group()
      this.key = key
      this.lastFlight = rt.flight
      this.lastView = rt.view
      this.lastData = rt.data
      rt.view.world.add(this.root)
      this.populate(rt)
    }
    const t = rt.flight.state.tick / HZ
    for (const fn of this.updates) fn(t)
  }
  populate(rt: Runtime) {
    const { flight: f, registry: r, data, quality } = rt,
      w = f.world,
      s = f.state,
      g = this.root
    const rng = random(w.config.seed)
    // No precipitation is reported by our weather contract. Only an
    // explicit private preview can add drops. A stable cell around the
    // flight keeps them in world space without fitting a box to the camera.
    if (
      r.activeIn('living') &&
      rt.showersAt !== null &&
      !rt.reduced &&
      !rt.playback &&
      quality.resolution >= 100
    ) {
      const count = Math.min(2180, Math.floor(quality.particles * 0.21))
      const coords = new Float32Array(count * 6)
      const seeds = Float32Array.from({ length: count * 3 }, () => rng() * 128)
      const gbuf = new T.BufferGeometry()
      const attr = new T.BufferAttribute(coords, 3).setUsage(T.DynamicDrawUsage)
      gbuf.setAttribute('position', attr)
      const rain = new T.LineSegments(
        gbuf,
        new T.LineBasicMaterial({ color: '#cae4f0', transparent: true, opacity: 0.31, depthWrite: false }),
      )
      rain.frustumCulled = false
      rain.name = 'simulated showers'
      g.add(rain)
      const wrap = (a: number) => a - 128 * Math.floor(a / 128 + 0.5)
      this.updates.push((t) => {
        const { east, north } = rt.visualWind()
        const dt = 1 / 26
        rain.position.set(s.x, s.y, s.z)
        for (let i = 0, n = 0; i < count; i++, n += 6) {
          const x = wrap(seeds[3 * i] + east * t - s.x),
            z = wrap(seeds[3 * i + 2] - north * t - s.z)
          const y = wrap(seeds[3 * i + 1] - 26 * t - s.y)
          const hidden = x * x + y * y + z * z < 100 || y < -s.agl + 1.9
          coords[n] = x
          coords[n + 1] = y
          coords[n + 2] = z
          coords[n + 3] = hidden ? x : x + east * dt
          coords[n + 4] = hidden ? y : y - 1
          coords[n + 5] = hidden ? z : z - north * dt
        }
        attr.needsUpdate = true
      })
    }
    if (r.activeIn('atlas')) {
      for (const p of atlasField(data.payload.atlas, w, r.parameter('atlas'))) {
        const h = w.ground(p.x, p.z)
        rod(g, '#e6ffc1', [p.x, h, p.z], [p.x, p.y, p.z], 3)
        const jewel = mesh(g, new T.OctahedronGeometry(19), '#c9ff91', p.x, p.y, p.z, true)
        const label = tag(p.site.title, '#ceff95')
        label.position.set(p.x, p.y + 42, p.z)
        g.add(label)
        this.updates.push((t) => {
          const d = Math.hypot(p.x - s.x, p.z - s.z)
          label.visible = d < 1600
          const width = clamp(d * 0.25, 72, 350)
          label.scale.set(width, width / 8, 1)
          jewel.rotation.y = rt.reduced ? 0 : t
          jewel.position.y = p.y + (rt.reduced ? 0 : Math.sin(t * 1.7 + p.index) * 8)
        })
      }
    }
    if (r.activeIn('storm')) {
      for (const q of quakeField(data.payload.quakes, w, r.parameter('storm'))) {
        const color = q.mag >= 5 ? '#f877c7' : '#64eef8'
        const column = mesh(
          g,
          new T.CylinderGeometry(q.radius * 0.188, q.radius, q.height, 6),
          color,
          q.x,
          q.y + q.height * 0.5,
          q.z,
          true,
        )
        column.material.transparent = true
        column.material.opacity = 0.59
        const wave = mesh(
          g,
          new T.TorusGeometry(q.radius * 2, 2.7, 5, 30),
          color,
          q.x,
          q.y + q.height,
          q.z,
          true,
        )
        wave.rotation.x = Math.PI / 2
        const label = tag('M ' + q.mag + '  /  ' + q.km.toFixed(1) + ' km', color)
        label.position.set(q.x, q.y + q.height + 35, q.z)
        label.scale.set(183, 23, 1)
        g.add(label)
        this.updates.push((t) => {
          wave.scale.setScalar(1 + (rt.reduced ? 0 : 0.26 * Math.sin(t * q.mag * 0.3 + q.km)))
          label.visible = Math.hypot(q.x - s.x, q.z - s.z) < 1550
        })
      }
    }
    if (r.activeIn('dream')) {
      const rings = dreamRings(w)
      for (const p of rings) {
        const ring = mesh(
          g,
          new T.TorusGeometry(p.radius, p.radius * 0.037, 6, quality.resolution > 160 ? 80 : 40),
          ['#aaffde', '#ffc1ec', '#92d4ff'][p.color],
          p.x,
          p.y,
          p.z,
          true,
        )
        const c = mesh(g, new T.IcosahedronGeometry(p.radius * 0.13, 0), '#f7f5ff', p.x, p.y, p.z)
        this.updates.push((t) => {
          const a = (rt.reduced ? 0 : t * r.parameter('dream') * 0.48) + p.phase
          ring.rotation.set(0.35 * Math.cos(a), p.phase + a * 0.16, 0.23)
          c.position.x = p.x + Math.sin(a) * p.radius
          c.position.y = p.y + Math.cos(a) * p.radius
          c.rotation.y = a
        })
      }
      const n = quality.particles,
        values = new Float32Array(n * 3),
        colors = new Float32Array(n * 3)
      let x = 0.01,
        y = 0.01,
        z = 0.01
      // Lorenz attractor integrated once, then reoriented by the aeroplane's bank.
      for (let i = 0; i < n; i++) {
        const dt = 0.005
        ;[x, y, z] = [x + dt * 10 * (y - x), y + dt * (x * (28 - z) - y), z + dt * (x * y - (8 * z) / 3)]
        values.set([x * 28, z * 19, y * 23], i * 3)
        colors.set([0.42 + z * 0.012, 0.3 + (i / n) * 0.55, 0.99], i * 3)
      }
      const b = new T.BufferGeometry()
      b.setAttribute('position', new T.BufferAttribute(values, 3))
      b.setAttribute('color', new T.BufferAttribute(colors, 3))
      const stars = new T.Points(
        b,
        new T.PointsMaterial({
          vertexColors: true,
          size: 6,
          transparent: true,
          opacity: 0.83,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      stars.position.set(40, 70, 1120)
      g.add(stars)
      this.updates.push((t) => {
        stars.rotation.y = rt.reduced ? 0 : t * 0.047 + s.bank * 0.42
      })
    }
    if (r.activeIn('anatomy')) {
      const colors = [0x78ffb8, 0xff5b87, 0x80e9ff, 0xffe584]
      const arrows = colors.map((color) => {
        const a = new T.ArrowHelper(new T.Vector3(0, 1, 0), new T.Vector3(), 1, color)
        g.add(a)
        return a
      })
      const trails = Array.from({ length: 15 }, (_, i) => {
        const geom = new T.BufferGeometry()
        geom.setAttribute('position', new T.BufferAttribute(new Float32Array(72), 3))
        const line = new T.Line(
          geom,
          new T.LineBasicMaterial({ color: '#bef8fe', transparent: true, opacity: 0.61 }),
        )
        line.frustumCulled = false
        g.add(line)
        return line
      })
      this.updates.push((t) => {
        const orientation = new T.Euler(s.pitch, -s.heading, -s.bank, 'YXZ')
        const dirs = [
          new T.Vector3(0, 1, 0).applyEuler(new T.Euler(s.path, -s.heading, -s.bank, 'YXZ')),
          new T.Vector3(0, -1, 0),
          new T.Vector3(0, 0, -1).applyEuler(orientation),
          new T.Vector3(0, 0, 1).applyEuler(new T.Euler(s.path, -s.heading, 0, 'YXZ')),
        ]
        const forces = Object.values(forceReadout(s))
        arrows.forEach((a, i) => {
          const length = (forces[i] / s.forces.weight) * 5 * r.parameter('anatomy')
          a.position.set(s.x, s.y + 1.39, s.z)
          a.setDirection(dirs[i].multiplyScalar(Math.sign(length) || 1))
          a.setLength(Math.max(0.01, Math.abs(length)), Math.min(0.65, Math.abs(length) * 0.24), 0.31)
        })
        for (const [i, line] of trails.entries()) {
          const pos = line.geometry.getAttribute('position')
          for (let j = 0; j < 24; j++) {
            const z = (j - 8) * 0.7,
              deflect = Math.sin(Math.max(0, z) * 0.55) * s.forces.load * 0.18
            const v = new T.Vector3(
              (i - 7) * 0.81,
              Math.exp(-z * z * 0.28) * 0.5 - deflect + Math.sin(j * 0.4 - t * 5) * 0.042,
              z,
            ).applyEuler(orientation)
            pos.setXYZ(j, v.x, v.y, v.z)
          }
          pos.needsUpdate = true
          line.position.set(s.x, s.y + 1.36, s.z)
        }
      })
    }
  }
}
