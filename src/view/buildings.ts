import { slabs } from './inlay.ts'
import * as T from 'three/webgpu'
import { block, brace, piece, weld, type XYZ } from './assembly.ts'
import { livery, pavement, type Finish } from './optics.ts'
import type { World } from '../engine/world.ts'
import { quarters } from './district.ts'
import { random } from '../engine/random.ts'

// One instanced draw per finish, grouped locally so a settlement behind
// the camera isn't paid for by every flight through the valley.
class Buildings {
  rows = new Map<Finish | 'lamp', { matrix: T.Matrix4; colour: T.Color }[]>()
  add(colour: string, finish: Finish | 'lamp', at: XYZ, size: XYZ, yaw = 0, roll = 0) {
    const rows = this.rows.get(finish) ?? []
    this.rows.set(finish, rows)
    const matrix = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(0, yaw, roll, 'YXZ'))
      .scale(new T.Vector3(...size))
    matrix.setPosition(...at)
    rows.push({ matrix, colour: new T.Color(colour) })
  }
  finish(parent: T.Group, shadows = false) {
    const geo = new T.BoxGeometry(1, 1, 1)
    for (const [name, parts] of this.rows) {
      const mat = name === 'lamp' ? new T.MeshBasicMaterial({ color: 0xffffff }) : livery('#ffffff', name)
      const m = new T.InstancedMesh(geo, mat, parts.length)
      m.name = 'infill/' + name
      for (const [i, p] of parts.entries()) {
        m.setMatrixAt(i, p.matrix)
        m.setColorAt(i, p.colour)
      }
      m.castShadow = m.receiveShadow = shadows && name !== 'lamp'
      m.computeBoundingSphere()
      parent.add(m)
    }
  }
}
const seal = '#293943',
  plaster = '#d6d3c2',
  aluminium = '#acaea8',
  slate = '#4b6269',
  glazing = '#4e7181'
export function apron(runway: T.Group, w: World, low: boolean) {
  const r = w.config.runway,
    earth = w.config.kind === 'earth'
  const b = new Buildings()
  const edge = r.width * 0.5
  const { service, terminal, strip, apronStart } = slabs(w.config)
  const span = service.length
  b.add('#888985', 'asphalt', [service.x, pavement - 0.105, service.z], [service.width, 0.202, span])
  // Shoulders meet the top course below the edge, never paint or collision.
  for (const s of [-1, 1]) {
    const shoulder = strip.width * 0.5 - edge
    b.add(
      '#6f716e',
      'asphalt',
      [s * (edge + shoulder * 0.5), pavement - 0.045, 0],
      [shoulder, 0.08, r.length],
    )
    b.add('#555655', 'asphalt', [s * (edge + 3.43), pavement - 0.043, 0], [0.173, 0.085, r.length])
    const x = s * (edge + 1.56),
      count = Math.max(8, Math.ceil(r.length / 58))
    for (let j = 0; j <= count; j++) {
      const z = (j / count - 0.5) * r.length
      b.add('#343f42', 'steel', [x, 0.14, z], [0.33, 0.28, 0.322])
      b.add('#f9d678', 'skin', [x, 0.28, z], [0.187, 0.12, 0.187])
      b.add(j === 0 || j === count ? '#abe1ce' : '#fff4ca', 'lamp', [x, 0.386, z], [0.239, 0.138, 0.253])
    }
  }
  const count = earth ? 5 : 4
  const pitch = span / (count + 1.6)
  for (let j = 0; j < count; j++) {
    const z = (j + 2) * pitch - apronStart,
      x = -edge - 35
    const wide = Math.min(39, pitch * 0.844),
      height = earth ? 12 : j === 1 ? 6 : 8
    const color = earth ? '#e0ddd2' : j === 1 ? '#b38676' : plaster
    b.add(color, 'rock', [x, height * 0.5 - 0.9, z], [26, height + 1.8, wide])
    b.add('#7d8886', 'steel', [x + 13.06, height * 0.475, z], [0.195, height * 0.89, wide * 0.88])
    for (const s of [-1, 1]) {
      b.add(
        s < 0 ? '#536977' : '#68808a',
        'steel',
        [x + s * 6.92, height + 0.81, z],
        [14.18, 0.48, wide + 1.28],
        0,
        -s * 0.149,
      )
      b.add(seal, 'steel', [x + 13.64, height - 0.44, z + s * wide * 0.436], [0.392, 1.1, 0.43])
    }
    b.add('#28495d', 'glass', [x + 13.19, height * 0.68, z], [0.16, height * 0.163, wide * 0.82])
    if (!low)
      for (let k = 0; k <= 8; k++) {
        b.add(
          '#acb8b4',
          'steel',
          [x + 13.36, height * 0.474, z + (k - 4) * wide * 0.107],
          [0.185, height * 0.899, 0.126],
        )
      }
    b.add('#e9e4d8', 'asphalt', [x + 17, pavement - 0.011, z], [7.58, 0.019, 0.31])
    b.add('#6a797b', 'steel', [x + 9, height + 0.62, z - wide * 0.26], [3.4, 1.22, 4.47])
  }
  const towerZ = -apronStart + pitch * 0.624,
    tx = -edge - 35.4
  const h = earth ? 32 : 22
  b.add(plaster, 'rock', [tx, h * 0.5 - 0.6, towerZ], [6.48, h + 1.2, 6.44])
  b.add(slate, 'steel', [tx + 3.27, h * 0.55, towerZ], [0.22, h * 0.83, 2.1])
  for (const [y, width, material, colour] of [
    [h, 11, 'rock', plaster],
    [h + 2.36, 10.6, 'glass', glazing],
    [h + 4.82, 12.2, 'steel', slate],
  ] as const) {
    b.add(colour, material, [tx, y, towerZ], [width, material === 'glass' ? 4.1 : 0.82, width])
  }
  for (const side of [-1, 1])
    for (let n = -2; n <= 2; n++)
      b.add(aluminium, 'steel', [tx + side * 5.36, h + 2.24, towerZ + n * 2.6], [0.23, 4.32, 0.245])
  b.add(seal, 'steel', [tx, h + 8, towerZ], [0.28, 7, 0.28])
  b.add('#ff9e91', 'lamp', [tx, h + 11.6, towerZ], [0.39, 0.27, 0.39])
  if (earth) {
    const x = terminal.x
    // Generic apron and finger piers are illustrative, never mapped buildings.
    b.add('#969691', 'asphalt', [x, pavement - 0.089, terminal.z], [terminal.width, 0.17, terminal.length])
    b.add('#d6d4cf', 'rock', [x + 8, 5, -18], [23, 13, span * 0.72])
    b.add('#728693', 'glass', [x - 4, 8.12, -18], [1.31, 4.38, span * 0.69])
    b.add('#b7c2c4', 'steel', [x + 8, 11.6, -18], [27, 1.06, span * 0.73])
    for (let i = -3; i <= 3; i++) {
      b.add('#8e9899', 'steel', [x - 8.4, 5.37, -18 + i * span * 0.09], [11, 3.16, 3.6])
      b.add('#d2ccc5', 'cockpit', [x - 14, 4.61, -18 + i * span * 0.09], [4.8, 5.36, 5.4])
    }
  }
  b.finish(runway, true)
}
function lighthouse(w: World, p: XYZ, low: boolean) {
  const g = new T.Group()
  g.position.set(...p)
  g.name = 'harbour light'
  const br = '#8a4341'
  const rock = '#645f58'
  const rng = random(w.config.seed + 395)
  for (let i = 0; i < (low ? 8 : 23); i++) {
    const a = i * 2.39996,
      d = i === 0 ? 0 : 9 + 12 * rng()
    const m = piece(g, new T.DodecahedronGeometry(6 + rng() * 6, 0), rock, 'rock', [
      d * Math.sin(a),
      rng() * 5 - 3,
      d * Math.cos(a),
    ])
    m.rotation.set(rng() * 3, rng() * 3, rng() * 3)
  }
  brace(g, '#696969', 'rock', [0, -5, 0], [0, 6, 0], 17, 13, 16)
  brace(g, plaster, 'rock', [0, 6, 0], [0, 53, 0], 8.2, 4.28, 20)
  for (const h of [17, 37])
    brace(g, br, 'rock', [0, h, 0], [0, h + 8.92, 0], 8.34 - (h - 6) * 0.0834, 8.34 - (h + 2.92) * 0.0834, 20)
  brace(g, seal, 'steel', [0, 52.3, 0], [0, 54, 0], 4.36, 6.62, 20)
  brace(g, glazing, 'glass', [0, 54, 0], [0, 59, 0], 3.98, 3.98, 16)
  brace(g, '#f0e9ba', 'skin', [0, 55.8, 0], [0, 57.6, 0], 4, 4, 16)
  brace(g, seal, 'steel', [0, 59, 0], [0, 64, 0], 5.2, 0.83, 16)
  brace(g, seal, 'steel', [0, 64, 0], [0, 67, 0], 0.19, 0.1)
  for (let i = 0; i < 8; i++) {
    const x = 4.04 * Math.sin(Math.PI * i * 0.25),
      z = 4.04 * Math.cos(Math.PI * i * 0.25)
    brace(g, slate, 'steel', [x, 54, z], [x, 59, z], 0.162)
  }
  if (!low)
    for (let i = 0; i < 7; i++)
      block(g, seal, 'glass', [0, 9 + i * 5.51, 8.23 - i * 0.464], [0.881, 2.16, 0.56])
  return weld(g)
}
function breakwater(w: World, p: XYZ) {
  const g = new T.Group()
  g.name = 'Breakwater / tidal wharf'
  const b = new Buildings(),
    rand = random(w.config.seed + 99)
  const [x, , z] = p
  const walls = [plaster, '#ccba9f', '#d9d4cb', '#956a61', '#918a7c']
  const roofs = ['#624d45', '#8a5148', '#344c53', '#647582', '#716b63']
  // Step the village down to the water. The first service street and
  // landings are built over the same local profile as the jetty.
  for (let j = -7; j <= 7; j++) {
    const cz = z + j * 27
    for (let i = -3; i <= 1; i++) {
      const cx = x + i * 24 - 6 + rand() * 4
      const y = w.raw(cx, cz)
      if (y < 2.4 || rand() < 0.13) continue
      const h = 5 + rand() * 7.2,
        r = Math.floor(rand() * 5)
      b.add(walls[r], 'rock', [cx, y + h * 0.5 - 3, cz], [15, h + 6, 19])
      for (const s of [-1, 1])
        b.add(roofs[r], 'rock', [cx + s * 3.79, y + h + 0.94, cz], [8.33, 1, 20.48], 0, -s * 0.254)
      b.add('#3d525e', 'glass', [cx + 7.54, y + h * 0.64, cz], [0.14, h * 0.213, 14])
      if (r === 3) b.add('#6c6863', 'rock', [cx - 2, y + h + 2, cz + 4], [1.42, 3.7, 1.51])
    }
    const X = x - 18,
      Y = w.raw(X, cz)
    if (Y > 1) b.add('#847c70', 'asphalt', [X, Y + 0.413, cz], [6.1, 1.13, 26.99])
  }
  const jetty = x + 116
  b.add('#69594f', 'rock', [jetty, 2.2, z], [7, 1.36, 312])
  for (const j of [-2, -1, 0, 1, 2]) {
    const cz = z + j * 68
    b.add('#76675e', 'rock', [jetty + 24, 2.21, cz], [135, 1.27, 6.4])
    for (let k = -2; k <= 5; k++) b.add('#3e3f3b', 'rock', [jetty + k * 16, -0.82, cz], [1.41, 6, 1.41])
    for (const side of [-1, 1]) {
      const cx = jetty + 46 + rand() * 37
      const h = cz + side * 7.8
      if (w.raw(cx, h) > -0.6) continue
      b.add('#425e70', 'skin', [cx, 0.18, h], [11.5, 2.13, 4])
      b.add('#dddcd3', 'skin', [cx + 1, 1.5, h], [8.9, 1.46, 3.65])
      b.add('#b4b7b5', 'steel', [cx, 8.27, h], [0.12, 15.42, 0.12])
    }
  }
  b.finish(g)
  return g
}
function needles(w: World, p: XYZ) {
  const g = new T.Group()
  g.name = 'Twin Needles / signal towers'
  const b = new Buildings()
  for (let j = 0; j < 2; j++) {
    const x = p[0] + j * 130,
      z = p[2],
      y = w.ground(x, z)
    brace(g, '#615d57', 'rock', [x, y - 13, z], [x, y + 8, z], 24, 17, 10)
    brace(g, '#99968e', 'rock', [x, y + 6, z], [x, y + 143, z], 10.2, 4.8, 12)
    brace(g, '#d0cfbf', 'steel', [x, y + 141, z], [x, y + 190, z], 3.8, 1.04, 12)
    for (const h of [92, 118, 142]) {
      brace(g, seal, 'steel', [x, y + h, z], [x, y + h + 3, z], 11, 11, 16)
      brace(g, '#9f453d', 'skin', [x, y + h + 3, z], [x, y + h + 7, z], 8.7, 8.7, 16)
    }
    for (const side of [-1, 1])
      brace(g, '#b7b09e', 'steel', [x + side * 12.6, y + 7, z], [x + side * 3.8, y + 125, z], 1.06, 0.72, 6)
    b.add('#ca8172', 'lamp', [x, y + 191, z], [2, 2, 2])
  }
  weld(g)
  b.finish(g)
  return g
}
function settlement(w: World, low: boolean) {
  const g = new T.Group()
  const batches = Array.from({ length: 4 }, () => new Buildings())
  const warm = w.config.center.lat > -33 && w.config.center.lat < 34
  const bricks = warm
    ? ['#c3a586', '#c5b39d', '#aa907c', '#a18e79']
    : ['#8d8180', '#a39a89', '#aea596', '#b6aea8']
  const halls = ['#818280', '#777470', '#8c8780', '#a59d92']
  const tiles = warm
    ? ['#62493e', '#755349', '#855647', '#615b50']
    : ['#504d4b', '#57504e', '#594b43', '#4a545a']
  for (const { i, j, homes } of quarters(w)) {
    const b = batches[Number(i >= 0) * 2 + Number(j >= 0)]
    for (const p of homes) {
      const { x, y, z, h, kind, w: width, d } = p
      const shade = Math.floor(p.tint * 4)
      b.add(bricks[shade], 'rock', [x, y + h / 2 - 4, z], [width, h + 8, d])
      if (kind === 'house') {
        const slope = 0.238
        const roofHeight = y + h + width * 0.059
        for (const s of [-1, 1])
          b.add(
            tiles[shade],
            'rock',
            [x + s * width * 0.245, roofHeight, z],
            [width * 0.542 + 1.12, 0.69, d + 0.83],
            0,
            -s * slope,
          )
        if (!low && p.step)
          b.add(
            tiles[shade],
            'rock',
            [x + p.side * width * 0.29, roofHeight - 0.49, z + d * 0.37],
            [width * 0.79, 1.2, d * 0.38],
          )
        if (!low)
          b.add('#373e40', 'rock', [x + p.side * width * 0.497, y + h * 0.53, z], [0.29, h * 0.29, d * 0.62])
      } else {
        b.add(halls[shade], 'rock', [x, y + h + 0.32, z], [width + 0.88, 0.82, d + 0.88])
        if (!low) {
          b.add('#494948', 'rock', [x + width * 0.18, y + h + 0.81, z - 2.88], [width * 0.17, 1.54, 6])
          b.add('#b7b3ac', 'rock', [x + width * 0.2, y + h + 1.51, z - 2.8], [width * 0.18, 0.58, 6.02])
        }
        if (kind === 'office') {
          const bands = Math.ceil(h / 5)
          for (let k = 1; k < bands; k++)
            b.add(
              '#3e5661',
              'glass',
              [x, y + (h * k) / bands, z],
              [width + 0.21, (h / bands) * 0.69, d + 0.14],
            )
          b.add('#737776', 'steel', [x - 3, y + h + 1.71, z + 3], [width * 0.43, 3.2, d * 0.41])
        } else if (!low) b.add('#4d504d', 'rock', [x + p.side * width * 0.5, y + 3, z], [0.33, 6, d * 0.55])
      }
    }
  }
  for (const b of batches) b.finish(g)
  return g
}
export function neighbourhood(w: World, low: boolean) {
  const root = new T.Group()
  root.name = 'Illustrative buildings'
  if (w.config.kind === 'earth') root.add(settlement(w, low))
  else
    for (const l of w.landmarks) {
      const v: XYZ = [l.x, l.y, l.z]
      if (l.kind === 'beacon') root.add(lighthouse(w, v, low))
      if (l.kind === 'village') root.add(breakwater(w, v))
      if (l.kind === 'spire') root.add(needles(w, v))
    }
  return root
}
