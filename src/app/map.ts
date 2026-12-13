import type { Flight } from '../engine/game.ts'
import { rad } from '../engine/random.ts'
export function drawMap(canvas: HTMLCanvasElement, f: Flight, overview = false) {
  const { state: s, world: w } = f
  const ctx = canvas.getContext('2d')!,
    size = canvas.width,
    range = overview ? 3850 : 1680
  const x0 = overview ? 0 : s.x,
    z0 = overview ? 0 : s.z
  ctx.save()
  ctx.fillStyle = '#071f31db'
  ctx.fillRect(0, 0, size, size)
  ctx.translate(size * 0.5, size * 0.5)
  const unit = (0.5 * size) / range
  const n = overview ? 90 : 23,
    step = size / n
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i * step - size / 2,
        y = j * step - size / 2,
        h = w.ground(x0 + x / unit, z0 + y / unit)
      if (h > 0) {
        ctx.fillStyle = h < 50 ? '#21505b' : h < 160 ? '#2e6361' : h < 390 ? '#478073' : '#7b9985'
        ctx.fillRect(x, y, step + 0.4, step + 0.4)
      }
    }
  ctx.translate(-x0 * unit, -z0 * unit)
  ctx.save()
  ctx.rotate(w.config.runway.bearing * rad)
  ctx.fillStyle = 'white'
  ctx.fillRect(-3, (-w.config.runway.length * unit) / 2, 6, w.config.runway.length * unit)
  ctx.restore()
  ctx.font = '500 ' + (overview ? 17 : 22) + 'px monospace'
  for (const p of w.landmarks.slice(0, 5)) {
    ctx.fillStyle = '#f4eee3'
    ctx.fillRect(p.x * unit - 4, p.z * unit - 4, 8, 8)
    if (overview) ctx.fillText(p.name, p.x * unit + 10, p.z * unit)
  }
  if (f.activity.target) {
    const p = f.activity.target
    ctx.strokeStyle = '#cfff82'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(s.x * unit, s.z * unit)
    ctx.lineTo(p.x * unit, p.z * unit)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(p.x * unit, p.z * unit, 14, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(s.x * unit, s.z * unit)
  ctx.rotate(s.heading)
  ctx.beginPath()
  ctx.moveTo(0, -20)
  ctx.lineTo(-15, 16)
  ctx.lineTo(0, 9)
  ctx.lineTo(15, 16)
  ctx.closePath()
  ctx.fillStyle = '#d1ff9f'
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = 'white'
  ctx.fillText('N', x0 * unit - 6, z0 * unit - size * 0.5 + 27)
  ctx.restore()
}
