import { HZ } from '../engine/sim.ts'
import { offscreen } from '../view/guide.ts'
import { readings } from '../engine/readout.ts'
import { button, el } from './html.ts'
import type { Runtime } from './runtime.ts'
import { drawMap } from './map.ts'
import { rad } from '../engine/random.ts'
import { distance } from '../engine/activity.ts'
const print = (id: string, text: string) => {
  if (el(id).textContent !== text) el(id).textContent = text
}
const number = (n: number) => Math.round(n).toString()
export function updateHUD(rt: Runtime, onboard = false) {
  const { flight: f, frame } = rt,
    s = f.state
  if (rt.menu) return
  const r = readings(s)
  print('heading', String(r.heading).padStart(3, '0') + '°')
  print('height', String(r.feet))
  print('speed', String(r.knots))
  print('power', String(r.power))
  print('climb', String(r.climb))
  const throttle = el<HTMLInputElement>('throttle')
  if (!throttle.matches(':active')) throttle.value = number(s.controls.throttle * 100)
  if (!rt.touch && (rt.manual || frame % 7 === 0)) drawMap(el<HTMLCanvasElement>('radar'), f)
  const goal = f.activity.target,
    arrow = el('ringCue')
  el('reticle').hidden = onboard && rt.view.mode === 'orbit'
  const cue =
    !onboard && goal && rt.guidance && rt.view && rt.view.mode !== 'director'
      ? offscreen(rt.view.camera, f.world.origin, goal)
      : null
  arrow.hidden = !cue
  if (cue) {
    arrow.style.left = cue.left + '%'
    arrow.style.top = cue.top + '%'
    arrow.style.transform = 'translate(-50%,-50%) rotate(' + cue.rotation + 'rad)'
  }
  const heading = goal ? (Math.round(Math.atan2(goal.x - s.x, s.z - goal.z) / rad) + 360) % 360 : 0
  const bearing = rt.guidance ? ' · ' + String(heading).padStart(3, '0') + '°' : ''
  print(
    'goal',
    onboard
      ? 'Northpoint · ' +
          (s.phase === 'air' ? 'In flight' : s.touchdown ? 'Rollout' : 'Takeoff') +
          ' · ' +
          Math.floor(s.tick / HZ) +
          ' / 59 s'
      : (rt.ghost ? (rt.ghost.marker.visible ? 'Replay · ' : 'Route · ') : '') +
          f.activity.title +
          (goal ? bearing + ' · ' + number(distance(s, goal)) + ' m' : ''),
  )
  print(
    'status',
    s.stalled
      ? 'Stall · lower nose, add power'
      : onboard
        ? 'Steer to take over'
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
