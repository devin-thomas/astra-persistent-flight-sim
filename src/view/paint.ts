import * as T from 'three/webgpu'
import type { Aircraft } from '../engine/aircraft.ts'
import { random } from '../engine/random.ts'

// Original flat artwork. The same UV parametrisation is used by fixed and
// moving skins, so a flap break never leaves a decal hovering in mid-air.
export const enamel = '#ebece7',
  navy = '#203344'
export function artwork(
  name: string,
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
  small = false,
) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const scale = small ? 0.5 : 1
  canvas.width = width * scale
  canvas.height = height * scale
  const c = canvas.getContext('2d')
  if (!c) return null
  c.scale(scale, scale)
  paint(c)
  const t = new T.CanvasTexture(canvas)
  t.name = name
  t.colorSpace = T.SRGBColorSpace
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  return t
}
export function paintSkin(a: Aircraft, small = false) {
  const code = { prop: 'NP06', jet: 'VJ02', glider: 'ZE18', halo: 'LR04' }[a.id]
  const rng = random(1701)
  function patina(c: CanvasRenderingContext2D, w: number, h: number) {
    for (let i = 0; i < 1550; i++) {
      c.fillStyle = i % 3 === 0 ? 'rgba(56,41,28,.03)' : 'rgba(247,250,249,.05)'
      c.fillRect(rng() * w, rng() * h, 2 + rng() * 38, 0.4 + rng() * 0.8)
    }
  }
  function seam(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    rivets = true,
  ) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + width, y + height)
    c.strokeStyle = 'rgba(34,41,44,.57)'
    c.lineWidth = 1.13
    c.stroke()
    // A narrow paint lip beside the recess, prefiltered with the decal.
    c.save()
    c.translate(height ? 1.24 : 0, width ? 1.24 : 0)
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + width, y + height)
    c.lineWidth = 0.82
    c.strokeStyle = 'rgba(250,251,250,.57)'
    c.stroke()
    c.restore()
    if (!rivets) return
    const n = Math.floor(Math.hypot(width, height) / 7)
    c.fillStyle = 'rgba(21,31,39,.52)'
    for (let i = 0; i <= n; i++) {
      c.beginPath()
      c.arc(
        x + Math.sign(height) * 2.1 + (width * i) / n,
        y + Math.sign(width) * 2.1 + (height * i) / n,
        0.71,
        0,
        Math.PI * 2,
      )
      c.fill()
    }
  }
  const hull = artwork(
    'enamel/hull/' + code,
    1024,
    512,
    (c) => {
      c.fillStyle = enamel
      c.fillRect(0, 0, 1024, 512)
      c.fillStyle = '#bac3c7'
      c.fillRect(0, 322, 1024, 124)
      for (const side of [0, 1]) {
        c.save()
        if (side) {
          c.translate(0, 256)
          c.scale(1, -1)
        }
        // Centre the long cheat line around the side of the loft (a wrap in U).
        for (const k of [0, 512, -512]) {
          c.save()
          c.translate(0, k)
          c.fillStyle = a.accent
          c.beginPath()
          c.moveTo(0, -22)
          c.lineTo(227, -10)
          c.bezierCurveTo(424, 4, 675, -39, 1024, -49)
          c.lineTo(1024, 8)
          c.bezierCurveTo(685, 6, 372, 22, 223, 12)
          c.lineTo(0, 25)
          c.fill()
          c.fillStyle = navy
          c.beginPath()
          c.moveTo(0, -29)
          c.lineTo(258, -16)
          c.lineTo(1010, -61)
          c.lineTo(1010, -55)
          c.lineTo(258, -11)
          c.lineTo(0, -25)
          c.fill()
          c.save()
          c.translate(657, 31)
          if (side === 0) c.scale(-1, -1)
          else c.scale(1, -1)
          c.fillStyle = '#263443'
          c.font = '700 21px sans-serif'
          c.textAlign = 'center'
          c.fillText(code, 0, 0)
          c.restore()
          c.restore()
        }
        c.restore()
      }
      c.fillStyle = a.accent
      c.fillRect(0, 0, a.id === 'prop' ? 93 : 43, 512)
      c.fillStyle = navy
      c.fillRect(0, 0, 12, 512)
      for (const u of [38, 93, 177, 248, 300, 434, 521, 657, 742, 815, 927]) seam(c, u, 0, 0, 512)
      for (const v of [63, 126, 192, 305, 385, 447]) seam(c, 0, v, 1024, 0, false)
      c.fillStyle = 'rgba(32,47,60,.76)'
      for (const v of [14, 230, 486]) for (let j = 0; j < 5; j++) c.fillRect(130 + 6 * j, v, 3, 13)
      patina(c, 1024, 512)
    },
    small,
  )
  if (a.id === 'halo') return { hull, wing: null, fin: null }
  const wing = artwork(
    'enamel/wing/' + code,
    1024,
    384,
    (c) => {
      c.fillStyle = enamel
      c.fillRect(0, 0, 1024, 384)
      c.fillStyle = a.accent
      c.fillRect(646, 0, 35, 384)
      c.fillRect(723, 0, 278, 384)
      c.fillStyle = navy
      c.fillRect(986, 0, 38, 384)
      c.fillRect(706, 0, 8, 384)
      c.fillStyle = 'rgba(23,34,45,.1)'
      c.fillRect(0, 0, 1024, 24)
      c.fillStyle = navy
      c.fillRect(76, 281, 897, 4)
      for (const x of [121, 247, 395, 560, 646, 772, 874, 978]) seam(c, x, 0, 0, 384)
      for (const y of [42, 155, 241, 280, 299]) seam(c, 0, y, 1024, 0, y !== 155)
      for (let j = 0; j < 5; j++) {
        c.beginPath()
        c.ellipse(142 + j * 165, 210, 7, 11, 0, 0, Math.PI * 2)
        c.lineWidth = 1
        c.strokeStyle = '#667174'
        c.stroke()
      }
      for (const [r, col] of [
        [1, navy],
        [0.73, enamel],
        [0.49, a.accent],
      ] as const) {
        c.beginPath()
        c.ellipse(471, 138, (a.id === 'glider' ? 28 : 62) * r, 74 * r, 0, 0, 2 * Math.PI)
        c.fillStyle = col
        c.fill()
      }
      c.fillStyle = navy
      c.font = '600 11px sans-serif'
      c.fillText('NO STEP', 112, 353)
      patina(c, 1024, 384)
    },
    small,
  )
  const fin = artwork(
    'enamel/fin/' + code,
    512,
    256,
    (c) => {
      c.fillStyle = a.accent
      c.fillRect(0, 0, 512, 256)
      for (const [x, col] of [
        [150, navy],
        [192, enamel],
      ] as const) {
        c.fillStyle = col
        c.beginPath()
        c.moveTo(x, 0)
        c.lineTo(x + 90, 0)
        c.lineTo(x + 186, 256)
        c.lineTo(x + 88, 256)
        c.fill()
      }
      for (const x of [59, 217, 381, 490]) seam(c, x, 0, 0, 256)
      seam(c, 0, 184, 512, 0)
      patina(c, 512, 256)
    },
    small,
  )
  return { hull, wing, fin }
}
export function bladeDisk() {
  return artwork('composite/propeller', 256, 256, (c) => {
    c.translate(128, 128)
    const g = c.createRadialGradient(0, 0, 21, 0, 0, 128)
    for (const [t, a] of [
      [0, 0.18],
      [0.41, 0.1],
      [0.86, 0.052],
      [0.92, 0.14],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(17,20,26,' + a + ')')
    c.fillStyle = g
    c.fillRect(-128, -128, 256, 256)
    // Smooth angular shutter weighting. There are no solid wedges laid
    // over a second set of opaque blades.
    for (let i = 0; i < 256; i++) {
      const a = (i * Math.PI * 2) / 256
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 124, a, a + (Math.PI * 2) / 256 + 0.002)
      c.closePath()
      c.fillStyle = 'rgba(34,39,43,' + (0.012 + 0.039 * (1 + Math.sin(3 * a))) + ')'
      c.fill()
    }
  })
}
