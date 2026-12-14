import * as T from 'three/webgpu'
import { smooth } from '../engine/random.ts'
import type { Aircraft } from '../engine/aircraft.ts'
import type { Finish } from './optics.ts'
import { block, brace, oval, piece, weld, type XYZ } from './assembly.ts'
import { navy, enamel, bladeDisk } from './paint.ts'

const steel = '#9ba7ad',
  seal = '#1d242b',
  carbon = '#333c47',
  tau = Math.PI * 2
type Section = [number, number]
// Section pairs (axial position, radius), revolved about the local +Y
// axis. The inner wall is real: looking into a duct shows its throat.
function spun(g: T.Group, c: string, f: Finish, curve: Section[], n = 28) {
  const shape = new T.LatheGeometry(
    curve.map(([h, r]) => new T.Vector2(r, h)),
    n,
  )
  const m = piece(g, shape, c, f)
  m.material.side = T.DoubleSide
  return m
}
export type Drive = (t: number, setting: number) => void
function impeller(
  root: T.Group,
  r: number,
  n: number,
  at: XYZ,
  jet: boolean,
  sign: number,
  texture: T.Texture | null,
) {
  const mount = new T.Group()
  root.add(mount)
  mount.position.set(...at)
  if (jet) mount.rotation.x = Math.PI * 0.5
  const fan = new T.Group()
  fan.name = jet ? 'compressor' : 'lift impeller'
  mount.add(fan)
  for (let j = 0; j < n; j++) {
    const a = (j * tau) / n
    const heel = r * (jet ? 0.28 : 0.23)
    const points = [
      [-0.061, heel],
      [-0.09, r * 0.54],
      [-0.017, r * 0.93],
      [0.077, r * 0.982],
      [0.178, r * 0.96],
      [0.107, r * 0.61],
      [0.089, heel],
    ]
    const blade = new T.Shape(points.map(([x, z]) => new T.Vector2(x * r * (jet ? 0.72 : 1), z)))
    const geometry = new T.ExtrudeGeometry(blade, { depth: 0.014, bevelEnabled: false })
    const leaf = piece(fan, geometry, j % 2 ? '#69727a' : '#586370', 'steel')
    geometry.rotateX(Math.PI * 0.5)
    leaf.rotation.set(0, a, 0.31 * sign, 'YXZ')
  }
  weld(fan)
  const rim = new T.Mesh(
    new T.CircleGeometry(r, 32),
    new T.MeshBasicMaterial({
      color: '#5b6771',
      map: texture,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    }),
  )
  rim.rotation.x = -Math.PI * 0.5
  mount.add(rim)
  const surfaces: T.MeshStandardMaterial[] = []
  fan.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.material.transparent = true
      m.material.depthWrite = false
      surfaces.push(m.material)
      m.castShadow = false
    }
  })
  return (t: number, setting: number) => {
    const blur = smooth(0.04, 0.39, setting)
    fan.rotation.y = sign * t * (jet ? 16.59 : 13.81)
    fan.visible = blur < 0.997
    for (const m of surfaces) m.opacity = 1 - blur
    rim.visible = blur > 0.004
    rim.rotation.z = sign * t * 2.3
    rim.material.opacity = blur * (jet ? 0.63 : 0.83)
  }
}
export function twin(g: T.Group, root: T.Group, a: Aircraft, low: boolean): Drive {
  const shaft: Drive[] = []
  const map = bladeDisk()
  for (const s of [-1, 1]) {
    const nacelle = new T.Group()
    const x = s * 1.245,
      y = -0.585,
      z = 1.54
    nacelle.position.set(x, y, z)
    nacelle.rotation.x = Math.PI * 0.5
    g.add(nacelle)
    const d = low ? 20 : 36
    const join = 0.48
    // Enamel intake ring, dull internal liner, fastened core casing,
    // then a narrowing heat-stained, completely unlit exhaust.
    spun(
      nacelle,
      enamel,
      'skin',
      [
        [-2.19, 0.502],
        [-2, 0.546],
        [-1.38, 0.582],
        [0.6, 0.572],
        [1.13, 0.554],
        [1.64, 0.484],
      ],
      d,
    )
    spun(
      nacelle,
      a.accent,
      'accent',
      [
        [-2.031, 0.544],
        [-1.873, 0.562],
      ],
      d,
    )
    spun(
      nacelle,
      steel,
      'nickel',
      [
        [-2.12, 0.524],
        [-2.228, 0.488],
        [-2.244, 0.45],
        [-2.212, 0.414],
        [-2.16, 0.411],
      ],
      d,
    )
    spun(
      nacelle,
      '#383e44',
      'seal',
      [
        [-2.163, 0.413],
        [-1.906, 0.394],
        [-1.652, 0.372],
        [-1.41, 0.395],
      ],
      d,
    )
    brace(nacelle, '#121923', 'seal', [0, -1.38, 0], [0, -1.34, 0], 0.411, 0.412, d)
    brace(nacelle, '#546172', 'steel', [0, -1.827, 0], [0, -1.53, 0], 0.018, 0.117, d)
    shaft.push(impeller(root, 0.37, 17, [x, y, z - 1.582], true, s, map))
    for (const v of [-1.14, -0.775, 0.45, 1.08]) {
      const r = v < 0.3 ? 0.582 : v < 0.8 ? 0.578 : 0.564
      spun(
        nacelle,
        '#454852',
        'steel',
        [
          [v - 0.009, r],
          [v + 0.009, r + 0.002],
        ],
        d,
      )
    }
    spun(
      nacelle,
      carbon,
      'exhaust',
      [
        [1.618, 0.491],
        [1.756, 0.477],
        [2.08, 0.456],
        [2.414, 0.357],
      ],
      d,
    )
    spun(
      nacelle,
      '#8b827b',
      'exhaust',
      [
        [1.686, 0.489],
        [1.853, 0.484],
      ],
      d,
    )
    spun(
      nacelle,
      '#968c86',
      'nickel',
      [
        [2.359, 0.377],
        [2.425, 0.36],
        [2.428, 0.336],
      ],
      d,
    )
    spun(
      nacelle,
      '#211e24',
      'exhaust',
      [
        [2.428, 0.336],
        [1.873, 0.327],
        [1.44, 0.269],
      ],
      d,
    )
    brace(nacelle, '#0f1418', 'seal', [0, 1.39, 0], [0, 1.51, 0], 0.32, 0.31, d)
    brace(nacelle, '#504b4b', 'exhaust', [0, 1.42, 0], [0, 2.11, 0], 0.18, 0.037, d)
    if (!low)
      for (let i = 0; i < 15; i++) {
        const c = Math.cos((i * tau) / 15),
          q = Math.sin((i * tau) / 15)
        brace(
          nacelle,
          '#655e57',
          'exhaust',
          [c * 0.461, 2.02, q * 0.461],
          [c * 0.366, 2.365, q * 0.366],
          0.014,
          0.01,
          6,
        )
      }
    // Keep both fin roots, nacelle and the rear spar on a common fairing.
    oval(g, '#c3cacc', 'skin', [s * 0.906, 0.016, 2.337], [join, 0.35, 1.66], low ? 12 : 20)
    brace(g, '#818a8e', 'steel', [s * 0.83, 0.249, 2.19], [x, -0.3, 1.78], 0.169, 0.252, 10)
    for (const d of [1.75, 2.038]) block(g, navy, 'seal', [s * 1.554, -0.119, d], [0.09, 0.045, 0.153])
  }
  return (time, throttle) => {
    for (const fan of shaft) fan(time, throttle)
  }
}
function flange(
  parent: T.Group,
  a: number,
  b: number,
  r1: number,
  r2: number,
  y: number,
  half: number,
  colour: string,
  f: Finish,
) {
  const pos: number[] = [],
    indices: number[] = []
  const profile = [
    [r1, y - half * 0.62],
    [r1 + 0.076, y - half],
    [r2 - 0.067, y - half],
    [r2, y - half * 0.52],
    [r2, y + half * 0.55],
    [r2 - 0.07, y + half],
    [r1 + 0.081, y + half],
    [r1, y + half * 0.6],
  ]
  const n = Math.max(4, Math.ceil((b - a) * 25)),
    d = profile.length
  for (let j = 0; j <= n; j++) {
    const t = a + (b - a) * (j / n)
    for (const [r, h] of profile) pos.push(Math.sin(t) * r, h, Math.cos(t) * r * 0.854)
    if (j === n) continue
    for (let k = 0; k < d; k++) {
      const i = j * d + k,
        l = j * d + ((k + 1) % d)
      indices.push(i, l, i + d, l, l + d, i + d)
    }
  }
  for (let k = 2; k < d; k++) indices.push(0, k, k - 1, n * d, n * d + k - 1, n * d + k)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const m = piece(parent, geometry, colour, f)
  m.material.side = T.DoubleSide
  return m
}
export function liftRing(g: T.Group, root: T.Group, a: Aircraft, small: boolean): Drive {
  const drives: Drive[] = []
  const map = bladeDisk()
  const hardware = new T.Group()
  hardware.name = 'structural rails'
  g.add(hardware)
  for (const [r, y, colour, tube] of [
    [4.68, -0.05, navy, 0.092],
    [4.66, 0.077, a.accent, 0.044],
    [2.8, -0.048, steel, 0.073],
  ] as const) {
    const band = piece(hardware, new T.TorusGeometry(r, tube, 7, small ? 54 : 90), colour, 'steel', [0, y, 0])
    band.rotation.x = Math.PI * 0.5
    band.scale.y = 0.854
  }
  const count = 6
  for (let i = 0; i < count; i++) {
    const theta = ((i + 0.5) * tau) / count
    const x = Math.sin(theta) * 3.77,
      z = Math.cos(theta) * 3.77 * 0.854
    const mount = new T.Group()
    mount.position.set(x, 0.058, z)
    g.add(mount)
    const seg = small ? 24 : 40
    spun(
      mount,
      enamel,
      'skin',
      [
        [-0.262, 0.672],
        [-0.209, 0.739],
        [-0.103, 0.803],
        [0.143, 0.808],
        [0.224, 0.779],
        [0.306, 0.729],
        [0.309, 0.69],
      ],
      seg,
    )
    spun(
      mount,
      a.accent,
      'accent',
      [
        [0.073, 0.814],
        [0.158, 0.815],
      ],
      seg,
    )
    spun(
      mount,
      steel,
      'nickel',
      [
        [0.263, 0.756],
        [0.317, 0.714],
        [0.312, 0.681],
        [0.262, 0.643],
      ],
      seg,
    )
    spun(
      mount,
      seal,
      'seal',
      [
        [0.283, 0.654],
        [0.192, 0.631],
        [-0.082, 0.628],
        [-0.247, 0.663],
        [-0.274, 0.677],
      ],
      seg,
    )
    for (let k = 0; k < 3; k++) {
      const t = (k * tau) / 3 + 0.46
      brace(
        mount,
        '#849199',
        'steel',
        [0, -0.119, 0],
        [Math.cos(t) * 0.68, -0.122, Math.sin(t) * 0.68],
        0.052,
        0.027,
        7,
      )
    }
    oval(mount, navy, 'exhaust', [0, 0.059, 0], [0.198, 0.248, 0.198], 14)
    oval(mount, steel, 'nickel', [0, 0.204, 0], [0.133, 0.124, 0.133], 14)
    drives.push(impeller(root, 0.61, 8, [x, 0.174, z], false, i % 2 ? -1 : 1, map))
    const delta = theta + tau / 12
    const point = (t: number, r: number, h: number): XYZ => [Math.sin(t) * r, h, Math.cos(t) * r * 0.854]
    const mount1 = point(delta, 0.33, -0.21)
    const mount2 = point(delta, 3.51, -0.078)
    brace(g, carbon, 'steel', mount1, mount2, 0.197, 0.108, 9)
    brace(g, enamel, 'skin', point(delta, 0.45, -0.155), point(delta, 3.3, 0.001), 0.151, 0.086, 9)
    for (const s of [-1, 1])
      brace(
        g,
        navy,
        'steel',
        point(delta, 1.9, -0.076),
        point(delta + s * 0.294, 3.57, -0.075),
        0.075,
        0.102,
        8,
      )
    const gap = 0.242
    const l = theta + gap,
      h = theta + tau / 6 - gap
    flange(g, l, h, 2.91, 4.565, -0.027, 0.17, carbon, 'steel')
    for (const sign of [-1, 1]) {
      const start = sign === -1 ? l + 0.022 : delta + 0.006
      const end = sign === -1 ? delta - 0.006 : h - 0.022
      flange(g, start, end, 3.041, 4.482, 0.128, 0.059, enamel, 'skin')
      flange(g, start, end, 4.202, 4.417, 0.186, 0.012, a.accent, 'accent')
      flange(g, start, end, 2.957, 3.017, 0.106, 0.053, steel, 'nickel')
      const anchor = delta + sign * 0.322
      brace(g, carbon, 'steel', point(anchor, 3.11, -0.089), point(anchor, 4.658, -0.069), 0.073, 0.095, 8)
      if (!small) {
        for (let j = 0; j < 5; j++) {
          const slot = block(
            g,
            seal,
            'seal',
            point(delta + sign * (0.041 + 0.026 * j), 3.553, 0.192),
            [0.054, 0.014, 0.42],
          )
          slot.rotation.y = delta
        }
        for (const r of [3.16, 4.09, 4.418])
          brace(
            g,
            steel,
            'nickel',
            point(start + 0.025, r, 0.187),
            point(start + 0.025, r, 0.216),
            0.029,
            0.029,
            7,
          )
      }
    }
    // Pinpoint running lights only. They are visible emitters, not glow cards.
    const marker = piece(g, new T.SphereGeometry(0.044, 8, 6), a.accent, 'glass', point(delta, 4.746, 0.047))
    marker.material.emissive.set(a.accent)
    marker.material.emissiveIntensity = 1.8
    marker.userData.unbatched = true
  }
  // The gear lugs land on a pair of diagonal spars, not in empty space.
  for (const s of [-1, 1])
    for (const z of [-2.13, 1.25]) {
      const x = s * (z < 0 ? 2.041 : 2.43)
      brace(g, steel, 'steel', [s * 0.51, -0.24, z * 0.5], [x, -0.161, z], 0.123, 0.091, 8)
      brace(g, navy, 'steel', [x * 0.83, -0.2, z], [x, -0.14, z], 0.133, 0.147, 8)
    }
  return (time, throttle) => {
    for (const fan of drives) fan(time, throttle)
  }
}
