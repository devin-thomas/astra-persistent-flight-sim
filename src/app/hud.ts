import { button, el } from './html.ts'
import type { Runtime } from './runtime.ts'
import { drawMap } from './map.ts'
import { rad, turn } from '../engine/random.ts'
import { distance } from '../engine/activity.ts'
const print = (id: string, text: string) => {
  if (el(id).textContent !== text) el(id).textContent = text
}
const number = (n: number) => Math.round(n).toString()
export function updateHUD(rt: Runtime) {
  const { flight: f, frame } = rt,
    s = f.state
  if (rt.menu) return
  print('heading', String(Math.round(s.heading / rad + 360) % 360).padStart(3, '0') + '°')
  print('height', number(s.agl * 3.28084))
  print('speed', number(s.speed * 1.943844))
  print('power', number(s.controls.throttle * 100))
  print('climb', number(s.velocity.y * 196.85))
  const throttle = el<HTMLInputElement>('throttle')
  if (!throttle.matches(':active')) throttle.value = number(s.controls.throttle * 100)
  if (!rt.touch && (rt.manual || frame % 7 === 0)) drawMap(el<HTMLCanvasElement>('radar'), f)
  const goal = f.activity.target,
    arrow = el('ringCue')
  arrow.hidden = !goal
  if (goal) {
    const direction = turn(Math.atan2(goal.x - s.x, s.z - goal.z) - s.heading)
    arrow.style.transform = 'translateX(-50%) rotate(' + direction + 'rad)'
  }
  print('goal', f.activity.title + (goal ? ' · ' + number(distance(s, goal)) + ' m' : ''))
  print(
    'status',
    s.stalled
      ? 'Stall · lower nose, add power'
      : s.phase === 'ground'
        ? 'Ground · power up, then pull back'
        : s.controls.brake
          ? 'Brake'
          : s.controls.trim
            ? 'Trim ' + number(s.controls.trim * 100) + '%'
            : '',
  )
  const alert = el('alert'),
    stopped = s.phase === 'crashed' || s.paused
  if (alert.hidden === stopped) {
    alert.hidden = !stopped
    if (stopped) {
      print('alertTitle', s.paused ? 'Flight paused' : 'Ground impact')
      el('alertButtons').innerHTML =
        (s.paused ? button('pause', 'Resume', 'accent') : button('recover', 'Recover', 'accent')) +
        button('reset', 'Restart') +
        button('home', 'Hangar')
    }
  }
  if (rt.activePanel === 'settings') {
    const devices = Array.from(navigator.getGamepads?.() ?? []).filter((g) => g !== null)
    if (el('devices'))
      print(
        'devices',
        devices.map((d) => d.index + ': ' + d.axes.map((n) => n.toFixed(2)).join(' / ')).join(' · ') ||
          'No controller active',
      )
  }
}
