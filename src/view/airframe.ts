import { liftRing, twin, type Drive } from './propulsion.ts'
import * as T from 'three/webgpu'
import { dot, normalWorld, positionWorld, cameraPosition, normalize } from 'three/tsl'
import type { Aircraft } from '../engine/aircraft.ts'
import { smooth, clamp } from '../engine/random.ts'
import { piece, brace, arc, block, oval, weld, type XYZ } from './assembly.ts'
import { navy, enamel, paintSkin, bladeDisk } from './paint.ts'
import { airfoil, type Joint } from './wing.ts'
import { carriage } from './undercarriage.ts'
import { gear, stroke } from './optics.ts'
import type { State } from '../engine/sim.ts'

type Station = [number, number, number, number]
const metal = '#a6b1b5',
  seal = '#181e25',
  seat = '#a78565'

// Axial, radial, vertical, centre height. Sections stay monotone in Z;
// the tangent spline varies only the radii and waterline.
function loftPoints(stations: Station[], subdivisions: number) {
  const out: Station[] = []
  for (let k = 0; k < stations.length - 1; k++) {
    const a = stations[k],
      b = stations[k + 1],
      prev = stations[k - 1] ?? a,
      next = stations[k + 2] ?? b
    for (let j = 0; j < subdivisions; j++) {
      const t = j / subdivisions,
        t2 = t * t,
        t3 = t2 * t
      const v = (i: number) =>
        (2 * t3 - 3 * t2 + 1) * a[i] +
        (t3 - 2 * t2 + t) * 0.5 * (b[i] - prev[i]) +
        (-2 * t3 + 3 * t2) * b[i] +
        (t3 - t2) * 0.5 * (next[i] - a[i])
      out.push([a[0] + (b[0] - a[0]) * t, Math.max(0.001, v(1)), Math.max(0.001, v(2)), v(3)])
    }
  }
  out.push(stations.at(-1)!)
  return out
}
function shell(sections: Station[], small: boolean, half = false) {
  const rings = loftPoints(sections, small ? 2 : 3)
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const count = half ? (small ? 14 : 24) : small ? 20 : 36
  const near = rings[0][0],
    far = rings.at(-1)![0]
  for (let j = 0; j < rings.length; j++) {
    const [z, w, h, y] = rings[j]
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        t = u * Math.PI * (half ? 1 : 2)
      vertices.push(w * Math.cos(t), y + h * Math.sin(t), z)
      uv.push((z - near) / (far - near), 1 - u)
      const k = j * (count + 1) + i,
        l = k + count + 1
      if (j + 1 < rings.length && i < count) indices.push(k, k + 1, l, k + 1, l + 1, l)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  if (!half) {
    const normals = g.attributes.normal
    for (let j = 0; j < rings.length; j++) {
      const k = j * (count + 1),
        l = k + count
      const n = new T.Vector3()
        .fromBufferAttribute(normals, k)
        .add(new T.Vector3().fromBufferAttribute(normals, l))
        .normalize()
      normals.setXYZ(k, n.x, n.y, n.z)
      normals.setXYZ(l, n.x, n.y, n.z)
    }
  }
  return g
}
function coachwork(p: T.Group, skin: ReturnType<typeof paintSkin>, a: Aircraft, small: boolean) {
  const jet = a.id === 'jet',
    thin = a.id === 'glider',
    halo = a.id === 'halo'
  const width = jet ? 0.74 : thin ? 0.36 : halo ? 0.86 : 0.605
  const widthH = thin ? 0.398 : jet ? 0.692 : halo ? 0.61 : 0.604
  const nose = jet ? -6.45 : thin ? -3.23 : halo ? -3.25 : -2.77
  const cabin = jet ? -1.93 : thin ? -0.83 : halo ? -0.46 : -0.275
  const length = jet ? 1.64 : thin ? 1.21 : halo ? 1.39 : 1.178
  const zEnd = jet ? 5.03 : halo ? 3.34 : 4.61
  const hull: Station[] = [
    [nose - 0.04, 0.001, 0.001, 0.025],
    [nose, jet || thin || halo ? 0.057 : 0.362, jet || thin || halo ? 0.062 : 0.365, 0.025],
    [nose + (cabin - nose) * 0.23, width * 0.79, widthH * 0.785, 0.021],
    [nose + (cabin - nose) * 0.52, width * 0.925, widthH * 0.942, 0.015],
    [cabin - 0.27, width, widthH, 0],
    [cabin + 0.6, width * 0.974, widthH * 0.957, 0.025],
    [cabin + 1.5, width * 0.82, widthH * 0.76, 0.091],
    [cabin + (zEnd - cabin) * 0.68, width * (thin ? 0.375 : 0.462), widthH * (thin ? 0.39 : 0.542), 0.216],
    [zEnd - 0.38, width * 0.193, widthH * 0.254, 0.301],
    [zEnd, 0.008, 0.01, 0.328],
  ]
  const body = piece(p, shell(hull, small), skin.hull ? '#ffffff' : enamel, 'skin')
  body.material.map = skin.hull
  body.material.roughness = 0.284
  const base = 0.75 * widthH,
    high = jet ? 0.794 : thin ? 0.48 : halo ? 0.655 : 0.649
  const cw = width * 0.877
  const glassRings: Station[] = [
    [cabin - length, cw * 0.25, 0.025, base * 0.94],
    [cabin - length * 0.81, cw * 0.714, high * 0.427, base],
    [cabin - length * 0.41, cw * 0.959, high * 0.894, base],
    [cabin, cw, high, base],
    [cabin + length * 0.44, cw * 0.92, high * 0.918, base],
    [cabin + length * 0.83, cw * 0.608, high * 0.37, base],
    [cabin + length, cw * 0.26, 0.02, base * 0.921],
  ]
  const glass = new T.MeshStandardNodeMaterial({
    color: '#95bdcd',
    roughness: 0.095,
    metalness: 0.16,
    transparent: true,
    side: T.FrontSide,
    depthWrite: false,
  })
  glass.name = 'curved acrylic'
  glass.envMapIntensity = 2.62
  glass.opacityNode = dot(normalWorld, normalize(cameraPosition.sub(positionWorld)))
    .abs()
    .oneMinus()
    .pow(3)
    .mul(0.731)
    .add(0.203)
  const canopy = new T.Mesh(shell(glassRings, small, true), glass)
  canopy.name = 'flight canopy'
  canopy.renderOrder = 12
  p.add(canopy)
  // A dark sill blocks the lower arc; leave the seat and frame behind real glass.
  oval(p, seal, 'seal', [0, base + 0.022, cabin], [cw * 1.028, 0.156, length * 1.013], small ? 12 : 20)
  oval(p, navy, 'cockpit', [0, base + 0.068, cabin], [cw * 0.964, 0.15, length * 0.954], small ? 10 : 18)
  block(
    p,
    seat,
    'cockpit',
    [0, base + high * 0.438, cabin + 0.21 * length],
    [cw * 0.89, high * 0.603, 0.143],
  ).rotation.x = 0.148
  oval(
    p,
    '#725847',
    'cockpit',
    [0, base + high * 0.777, cabin + length * 0.249],
    [cw * 0.335, high * 0.128, 0.112],
    small ? 8 : 12,
  )
  // Light upholstery and shoulder belts reveal the depth behind the
  // Fresnel surface. A coaming masks the join to the painted nose.
  oval(
    p,
    '#323d45',
    'cockpit',
    [0, base + high * 0.286, cabin - length * 0.488],
    [cw * 0.72, high * 0.176, length * 0.151],
    small ? 10 : 14,
  )
  for (const side of [-1, 1]) {
    brace(
      p,
      '#e2d4bd',
      'cockpit',
      [side * cw * 0.21, base + high * 0.766, cabin + length * 0.224],
      [side * cw * 0.369, base + high * 0.374, cabin + length * 0.09],
      0.026,
    )
    block(
      p,
      '#9c7855',
      'cockpit',
      [side * cw * 0.361, base + high * 0.4, cabin + length * 0.19],
      [cw * 0.094, high * 0.49, 0.132],
    )
    const line = glassRings.map(([z, r, , y]): XYZ => [side * r, y + 0.028, z])
    arc(p, seal, 'seal', line, 0.034, small)
    brace(
      p,
      '#ddd3bd',
      'cockpit',
      [side * cw * 0.18, base + high * 0.74, cabin + 0.2 * length],
      [side * cw * 0.305, base + high * 0.2, cabin + 0.085 * length],
      0.02,
    )
  }
  for (const k of [1, 4, 5]) {
    const [z, w, h, y] = glassRings[k]
    const arch = Array.from({ length: 19 }, (_, i): XYZ => [
      w * Math.cos((Math.PI * i) / 18),
      y + h * Math.sin((Math.PI * i) / 18),
      z,
    ])
    arc(p, navy, 'seal', arch, k === 4 ? 0.031 : 0.019, small)
    if (k === 4)
      arc(
        p,
        enamel,
        'skin',
        arch.map(([x, y, z]): XYZ => [x * 1.012, y + 0.018, z]),
        0.014,
        small,
      )
  }
  const cap = glassRings.slice(1, 6).map(([z, , h, y]): XYZ => [0, y + h, z])
  arc(p, navy, 'seal', cap, 0.017, small)
  if (!halo) {
    brace(p, seal, 'seal', [0, 0.523, 1.33], [0, 0.917, 1.5], 0.024, 0.007)
    brace(p, metal, 'steel', [0, 0.444, 1.77], [0, 0.526, 1.77], 0.044, 0.034)
    for (const s of [-1, 1]) {
      const x = width * s
      brace(p, metal, 'steel', [x, 0.093, cabin + 0.071], [x, 0.094, cabin + 0.197], 0.019)
      if (a.id === 'prop') {
        // Pair of dark intakes set into the cowling. Aluminum headers
        // emerge from the lower edge rather than floating below the wing.
        oval(p, seal, 'seal', [s * 0.234, 0.065, -2.714], [0.133, 0.089, 0.082], small ? 10 : 16)
        brace(
          p,
          '#675c55',
          'exhaust',
          [s * 0.298, -0.225, -2.23],
          [s * 0.365, -0.536, -2.017],
          0.063,
          0.074,
          14,
        )
        brace(p, '#171b22', 'seal', [s * 0.365, -0.537, -2.017], [s * 0.367, -0.545, -2.012], 0.057)
      }
    }
  }
}
function rotor(p: T.Group, a: Aircraft, small: boolean) {
  const prop = a.id === 'prop',
    thin = a.id === 'glider'
  const spinner = new T.Group(),
    fan = new T.Group()
  const radius = thin ? 0.886 : 1.32
  if (prop || thin) {
    spinner.position.set(0, 0.037, thin ? -3.229 : -2.834)
    p.add(spinner)
    const hub = thin ? 0.126 : 0.272
    const spinnerSkin: Station[] = [
      [-hub * 1.479, 0.001, 0.001, 0],
      [-hub * 1.13, hub * 0.615, hub * 0.615, 0],
      [-hub * 0.38, hub * 0.956, hub * 0.956, 0],
      [0, hub, hub, 0],
      [0.073, hub * 0.861, hub * 0.861, 0],
    ]
    piece(spinner, shell(spinnerSkin, small), metal, 'nickel')
    brace(spinner, navy, 'seal', [0, 0, 0], [0, 0, 0.068], hub, hub, 32)
    for (let i = 0; i < (prop ? 3 : 2); i++) {
      const blade = new T.Group()
      blade.rotation.z = i * (prop ? (2 * Math.PI) / 3 : Math.PI)
      fan.add(blade)
      const shape = new T.Shape()
      shape.moveTo(-0.045, hub * 0.65)
      shape.bezierCurveTo(-0.16, radius * 0.46, -0.07, radius * 0.87, 0.015, radius)
      shape.lineTo(0.101, radius * 0.986)
      shape.bezierCurveTo(0.151, radius * 0.772, 0.153, radius * 0.38, 0.039, hub * 0.65)
      shape.closePath()
      const m = piece(
        blade,
        new T.ExtrudeGeometry(shape, {
          depth: 0.022,
          bevelSegments: 2,
          bevelThickness: 0.009,
          bevelSize: 0.01,
        }),
        seal,
        'seal',
      )
      m.rotation.y = 0.21
      oval(blade, enamel, 'skin', [0.052, radius * 0.938, 0], [0.063, 0.041, 0.027], 10)
    }
    weld(fan)
    spinner.add(fan)
  }
  const map = prop || thin ? bladeDisk() : null
  const disk = new T.Mesh(
    new T.PlaneGeometry(2 * radius, 2 * radius),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: true, depthWrite: false, opacity: 0 }),
  )
  disk.visible = false
  if (map) spinner.add(disk)
  else {
    disk.geometry.dispose()
    disk.material.dispose()
  }
  const blades = fan.children.filter((m) => m instanceof T.Mesh)
  for (const b of blades) {
    b.material.transparent = true
    b.material.depthWrite = false
  }
  return (time: number, throttle: number) => {
    const blur = smooth(0.055, 0.48, throttle)
    // Absolute tick phase avoids jumps after seeking or rebuilding. At
    // speed the shutter lobe takes over instead of aliased frame-to-frame
    // blades. Returning to idle restores the actual curved blades.
    fan.rotation.z = time * 19.273
    fan.visible = blur < 0.997
    if (map) {
      disk.visible = blur > 0.01
      disk.material.opacity = blur
      disk.rotation.z = time * 3.83
      for (const b of blades) {
        b.material.opacity = 1 - blur
        b.castShadow = blur < 0.4
      }
    }
  }
}
export function originalCraft(a: Aircraft, small = false) {
  const body = new T.Group(),
    staticParts = new T.Group()
  const joins: Joint[] = []
  const skin = paintSkin(a, small)
  coachwork(staticParts, skin, a, small)
  const glider = a.id === 'glider'
  const flex: T.Group[] = []
  let drive: Drive
  if (a.id === 'halo') {
    drive = liftRing(staticParts, body, a, small)
  } else {
    for (const side of [-1, 1]) {
      if (glider) {
        const spar = new T.Group(),
          fixed = new T.Group()
        body.add(spar)
        spar.name = side < 0 ? 'port spar' : 'starboard spar'
        airfoil(fixed, spar, a, skin, side, 'wing', joins, small)
        weld(fixed)
        spar.add(...fixed.children)
        flex.push(spar)
      } else airfoil(staticParts, body, a, skin, side, 'wing', joins, small)
      airfoil(staticParts, body, a, skin, side, 'tail', joins, small)
      if (side === 1 || a.id === 'jet') airfoil(staticParts, body, a, skin, side, 'fin', joins, small)
    }
    drive = a.id === 'jet' ? twin(staticParts, body, a, small) : rotor(body, a, small)
  }
  weld(staticParts)
  body.add(...staticParts.children)
  const wheels = carriage(a.id, small)
  body.add(wheels.root)
  return {
    body,
    wheels,
    joins,
    animate(time: number, throttle: number, agl: number, s?: State, bearing = 0) {
      drive(time, throttle)
      // Roll about the immutable runway axis. A heading correction must
      // not rotate the wheel by a kilometre's worth of accumulated travel.
      const progress = s ? (s.z * Math.cos(bearing) - s.x * Math.sin(bearing)) / gear[a.id].radius : 0
      wheels.animate(agl, progress, s?.controls.yaw ?? 0, stroke(a.id, s))
      if (glider) {
        const bend = clamp((s?.forces.load ?? 1) * 0.011, -0.017, 0.034)
        flex[0].rotation.z = -bend
        flex[1].rotation.z = bend
      }
      for (const j of joins) {
        j.hinge.quaternion.setFromAxisAngle(j.axis, j.scale * (s?.controls[j.channel] ?? 0))
      }
    },
  }
}
