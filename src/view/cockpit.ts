import * as T from 'three/webgpu'
import type { Aircraft, Archetype } from '../engine/aircraft.ts'
import type { State } from '../engine/sim.ts'
import { readings } from '../engine/readout.ts'
import { piece, brace, arc, oval, block, weld, type XYZ } from './assembly.ts'
import { navy, enamel, artwork, bladeDisk } from './paint.ts'
import { clamp, smooth } from '../engine/random.ts'

// CG-relative eye coordinates in metres. Body +Z is aft. The seat has
// its own non-colliding coaming shell; no second exterior model at the eye.
export const eyes: Record<Archetype, XYZ> = {
  prop: [0, 0.924, -0.108],
  glider: [0, 0.635, -0.679],
  jet: [0, 1.05, -1.708],
  halo: [0, 0.907, -0.282],
}
const trim = '#232a2f',
  seal = '#121920',
  silver = '#8e999d'
function readFace(g: T.Group) {
  const n = artwork('flight display', 576, 144, () => {})
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.643, 0.16075),
    new T.MeshBasicMaterial({ map: n, toneMapped: false, fog: false }),
  )
  screen.name = 'flight display'
  screen.position.set(0, -0.251, -0.801)
  screen.renderOrder = 14
  g.add(screen)
  if (n) {
    n.generateMipmaps = false
    n.minFilter = T.LinearFilter
    n.anisotropy = 1
  }
  const ctx = n ? (n.image as HTMLCanvasElement).getContext('2d') : null
  let prior = ''
  function update(s: State) {
    if (!ctx || !n) return
    const r = readings(s)
    const stamp = [r.knots, r.feet, r.heading, r.bank].join('/')
    if (prior === stamp) return
    prior = stamp
    const c = ctx
    c.fillStyle = '#07191f'
    c.fillRect(0, 0, 576, 144)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 21px monospace'
    c.fillStyle = '#a2c8d6'
    c.fillText('KNOTS', 75, 29)
    c.fillText('AGL FT', 480, 29)
    c.fillText('HDG', 218, 29)
    c.fillText('BANK', 340, 29)
    c.fillStyle = '#0d4451'
    for (const x of [150, 279, 385]) c.fillRect(x, 17, 2, 112)
    c.fillStyle = '#eeffff'
    c.font = 'bold 47px monospace'
    c.fillText(String(r.knots), 75, 84, 134)
    c.fillText(String(r.feet), 480, 84, 175)
    c.font = 'bold 41px monospace'
    c.fillStyle = '#92f2df'
    c.fillText(String(r.heading).padStart(3, '0') + '°', 217, 78, 110)
    c.fillStyle = '#e0fafe'
    c.fillText(String(r.bank) + '°', 333, 78, 89)
    c.save()
    c.translate(333, 114)
    c.rotate(s.bank)
    c.fillStyle = '#e4c282'
    c.fillRect(-24, -1.8, 48, 3.6)
    c.restore()
    c.fillStyle = '#9dcabe'
    for (let x = 0; x < 10; x++) c.fillRect(173 + x * 10, 119, x % 5 ? 1.6 : 2.5, x % 5 ? 5 : 9)
    n.needsUpdate = true
  }
  return update
}
function altimeter(g: T.Group, x: number) {
  const base = [x, -0.245, -0.836] as XYZ
  const dial = piece(g, new T.CylinderGeometry(0.077, 0.079, 0.018, 32), seal, 'seal', base)
  dial.rotation.x = Math.PI * 0.5
  const rim = piece(g, new T.TorusGeometry(0.078, 0.005, 6, 32), silver, 'steel', base)
  rim.position.z += 0.012
  for (let i = 0; i < 20; i++) {
    const t = (i * Math.PI) / 10
    const mark = block(
      g,
      i === 17 ? '#c88269' : enamel,
      'skin',
      [x + Math.sin(t) * 0.064, -0.245 + Math.cos(t) * 0.064, -0.821],
      [0.002, i % 5 ? 0.005 : 0.009, 0.002],
    )
    mark.rotation.z = -t
  }
  const needle = new T.Group()
  needle.position.set(x, -0.245, -0.814)
  block(needle, enamel, 'skin', [0, 0.023, 0], [0.0038, 0.059, 0.002])
  oval(needle, '#aeb6b5', 'steel', [0, 0, 0], [0.006, 0.006, 0.003], 10)
  return needle
}
export function cockpit(a: Aircraft) {
  const g = new T.Group(),
    frame = new T.Group(),
    dashboard = new T.Group(),
    face = new T.Group()
  g.name = 'seat / ' + a.id
  const halo = a.id === 'halo',
    thin = a.id === 'glider',
    jet = a.id === 'jet'
  const hood = jet ? '#303437' : thin ? '#32383c' : halo ? '#171c2e' : '#323134'
  const depth = jet ? 3.81 : thin ? 2.48 : 2.11
  const girth = jet ? 0.71 : thin ? 0.32 : halo ? 0.74 : 0.507
  // Low nose cap, visible seam and enamel stripe. The centreline remains
  // below the runway vanishing point at level flight.
  // Bulkhead forward of the instruments. Extending these ellipsoids too far
  // aft cuts through the display when the camera is inside a short/narrow hull.
  const length = (depth * 1.391 - 1.08) * 0.5
  oval(frame, enamel, 'skin', [0, -0.616, -1.08 - length], [girth, 0.393, length], 32)
  oval(frame, a.accent, 'accent', [0, -0.594, -1.075 - length], [girth * 0.29, 0.379, length], 32)
  if (halo) {
    for (const r of [2.96, 3.685]) {
      const rail = piece(
        frame,
        new T.TorusGeometry(r, 0.094, 9, 64),
        r < 3 ? '#596b72' : a.accent,
        'steel',
        [0, -0.424, 0.232],
      )
      rail.rotation.x = Math.PI * 0.5
      rail.scale.y = 0.854
    }
    for (const side of [-1, 1]) {
      const x = side * 1.869
      const lip = piece(frame, new T.TorusGeometry(0.737, 0.083, 8, 32), enamel, 'skin', [x, -0.36, -2.701])
      lip.rotation.x = Math.PI * 0.5
      const duct = piece(frame, new T.CylinderGeometry(0.685, 0.71, 0.3, 32), seal, 'seal', [
        x,
        -0.475,
        -2.701,
      ])
      duct.material.roughness = 0.5
      oval(frame, silver, 'steel', [x, -0.314, -2.701], [0.173, 0.075, 0.173], 14)
    }
  }
  // Gasket follows the silhouette of the laminated windshield.
  const half = thin ? 0.584 : jet ? 0.848 : halo ? 0.912 : 0.716
  for (const s of [-1, 1]) {
    const edge: XYZ[] = [
      [s * half * 1.13, -0.385, -0.962],
      [s * half * 0.932, 0.062, -1.024],
      [s * half * 0.799, 0.378, -1.042],
      [s * half * 0.61, 0.576, -1.037],
      [s * half * 0.326, 0.663, -1.022],
      [0, 0.706, -1.01],
    ]
    arc(frame, seal, 'seal', edge, thin ? 0.017 : 0.032)
    arc(
      frame,
      hood,
      'cockpit',
      edge.map(([x, y, z]): XYZ => [x * 1.041, y, z + 0.019]),
      thin ? 0.013 : 0.022,
    )
    if (!thin)
      arc(
        frame,
        silver,
        'steel',
        edge.slice(0, 3).map(([x, y, z]): XYZ => [x * 0.961, y + 0.007, z + 0.003]),
        0.003,
      )
    for (let k = 0; k < 3; k++)
      oval(
        frame,
        '#94948f',
        'steel',
        [s * half * (1.083 - k * 0.041), -0.281 + k * 0.1, -0.935],
        [0.008, 0.008, 0.005],
        8,
      )
    brace(
      frame,
      hood,
      'cockpit',
      [s * 0.677, -0.472, -0.524],
      [s * half * 1.26, -0.239, -1.173],
      0.027,
      0.045,
      13,
    )
  }
  const lip = arc(
    frame,
    trim,
    'cockpit',
    [
      [-1.35, -0.32, -1.09],
      [-0.63, -0.212, -1.077],
      [0, -0.199, -1.112],
      [0.63, -0.212, -1.077],
      [1.35, -0.32, -1.09],
    ],
    0.037,
  )
  lip.material.roughness = 0.82
  block(frame, hood, 'cockpit', [0, -0.437, -0.982], [2.47, 0.462, 0.19])
  block(frame, seal, 'seal', [0, -0.171, -0.957], [1.56, 0.023, 0.235])
  block(frame, navy, 'cockpit', [0, -0.448, -0.862], [1.31, 0.448, 0.055])
  const needles = [altimeter(frame, -0.469), altimeter(frame, 0.469)]
  for (const side of [-1, 1]) {
    block(dashboard, trim, 'cockpit', [side * 0.333, -0.253, -0.812], [0.022, 0.19, 0.03])
    for (const y of [-0.172, -0.329])
      oval(dashboard, silver, 'steel', [side * 0.334, y, -0.792], [0.004, 0.004, 0.004], 8)
  }
  block(dashboard, seal, 'cockpit', [0, -0.253, -0.847], [0.69, 0.208, 0.056])
  block(dashboard, hood, 'cockpit', [0, -0.146, -0.845], [0.705, 0.027, 0.146])
  block(dashboard, trim, 'cockpit', [0, -0.355, -0.845], [0.686, 0.032, 0.042])
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.071
    block(dashboard, i === 7 ? a.accent : '#475359', 'cockpit', [x, -0.378, -0.831], [0.041, 0.023, 0.031])
  }
  for (const side of [-1, 1]) {
    // Fasteners, sunken switch rail and capped selectors around the steam gauges.
    block(frame, trim, 'cockpit', [side * 0.468, -0.383, -0.827], [0.209, 0.054, 0.029])
    for (let k = 0; k < 5; k++) {
      const x = side * (0.389 + 0.039 * k)
      block(frame, k === 2 ? a.accent : '#8f989a', 'cockpit', [x, -0.382, -0.803], [0.026, 0.029, 0.014])
      block(frame, seal, 'seal', [x, -0.393, -0.798], [0.025, 0.01, 0.008])
    }
    for (const dy of [-0.34, -0.157])
      for (const x of [0.378, 0.562])
        oval(frame, silver, 'steel', [side * x, dy, -0.812], [0.0042, 0.0042, 0.0042], 8)
  }
  weld(frame)
  weld(dashboard)
  const update = readFace(face)
  dashboard.add(face)
  g.add(frame, dashboard, ...needles)
  g.traverse((o) => {
    o.castShadow = false
    o.receiveShadow = false
  })
  const eye = new T.Vector3(...eyes[a.id])
  let disk: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | undefined
  if (thin || a.id === 'prop') {
    const map = bladeDisk(),
      radius = thin ? 0.886 : 1.32
    disk = new T.Mesh(
      new T.PlaneGeometry(radius * 2, radius * 2),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.64, fog: false }),
    )
    disk.position.set(0, -eye.y + 0.24, thin ? -2.557 : -2.726)
    g.add(disk)
  }
  const spin = disk
  function draw(s: State, aspect: number, t: number) {
    dashboard.scale.x = clamp(aspect * 1.449, 0.495, 1)
    update(s)
    needles[0].rotation.z = 2.21 - clamp(s.speed / 180, 0, 1) * 4.42
    needles[1].rotation.z = -s.agl * 0.020614
    if (spin) {
      spin.rotation.z = t * 3.83
      spin.material.opacity = smooth(0.074, 0.4, s.controls.throttle) * 0.49
    }
  }
  return { g, eye, draw }
}
