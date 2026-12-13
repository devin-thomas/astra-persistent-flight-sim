import { el } from './html.ts'
import { clamp } from '../engine/random.ts'
import type { Runtime } from './runtime.ts'
export function gestures(rt: Runtime, invoke: (action: string) => void) {
  const starts = new Map<number, [number, number, number, number]>()
  const stick = el('stick'),
    handle = stick.querySelector('span')!,
    throttle = el<HTMLInputElement>('throttle')
  const end = (e: PointerEvent) => {
    if (starts.has(e.pointerId)) handle.style.transform = ''
    starts.delete(e.pointerId)
    rt.input.sticks.delete(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const start = starts.get(e.pointerId)
    if (!start) return
    const dx = e.clientX - start[0],
      dy = e.clientY - start[1]
    if (rt.view.mode === 'orbit' && e.target !== stick) {
      rt.view.pose.azimuth = start[2] - dx * 0.01
      rt.view.pose.elevation = clamp(start[3] + dy * 0.009, -1.4, 1.4)
      return
    }
    const mouse = e.target !== stick,
      scale = mouse ? 125 : stick.clientWidth * 0.32
    const x = clamp(dx / scale, -1, 1),
      y = clamp(dy / scale, -1, 1)
    rt.input.drag(e.pointerId, x, y, mouse)
    if (!mouse) handle.style.transform = 'translate(' + x * scale + 'px,' + y * scale + 'px)'
  }
  window.addEventListener('pointerdown', (e) => {
    if (rt.menu || rt.modal || e.button !== 0 || rt.restoring) return
    const target = e.target as Element
    if (target === el('brake')) {
      rt.takeOver()
      target.setPointerCapture(e.pointerId)
      rt.input.sticks.set(e.pointerId, { brake: 1 })
      return
    }
    if (target === rt.g.canvas || stick.contains(target)) {
      rt.takeOver()
      const j = stick.contains(target)
      const r = stick.getBoundingClientRect()
      ;(j ? stick : target).setPointerCapture(e.pointerId)
      starts.set(e.pointerId, [
        j ? r.left + r.width * 0.5 : e.clientX,
        j ? r.top + r.height * 0.5 : e.clientY,
        rt.view.pose.azimuth,
        rt.view.pose.elevation,
      ])
      if (j) {
        rt.input.drag(
          e.pointerId,
          (e.clientX - r.left - r.width / 2) / (r.width * 0.32),
          (e.clientY - r.top - r.height / 2) / (r.height * 0.32),
        )
      }
    }
  })
  window.addEventListener('pointermove', move)
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(name, (e) => end(e as PointerEvent))
  window.addEventListener('wheel', (e) => {
    if (rt.view.mode === 'orbit' && !rt.modal)
      rt.view.pose.distance = clamp(rt.view.pose.distance + e.deltaY * 0.035, 5, 450)
  })
  throttle.addEventListener('input', () => {
    rt.takeOver()
    rt.input.changes.throttle = Number(throttle.value) / 100
  })
  window.addEventListener('keydown', (e) => {
    if (rt.modal || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return
    if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return
    if (!rt.menu && rt.input.key(e.code, true)) {
      rt.takeOver()
      e.preventDefault()
      return
    }
    if (e.repeat) return
    const code = (
      {
        Escape: 'menu',
        KeyP: 'pause',
        KeyC: 'camera',
        KeyR: 'reset',
        KeyM: 'map',
        KeyL: 'lab',
        KeyH: 'help',
        Slash: 'help',
      } as Record<string, string>
    )[e.code]
    if (code && !rt.menu) {
      e.preventDefault()
      invoke(code)
    }
    if (rt.menu && e.code === 'Enter') invoke('launch')
  })
  window.addEventListener('keyup', (e) => rt.input.key(e.code, false))
  window.addEventListener('gamepaddisconnected', (e) => {
    rt.input.disconnect(e.gamepad.index)
    rt.notice('Controller disconnected. Keyboard and touch remain available.')
  })
  window.addEventListener('gamepadconnected', (e) => rt.input.connect(e.gamepad.index))
  window.addEventListener('blur', () => {
    rt.input.clear()
    starts.clear()
    handle.style.transform = ''
  })
  window.addEventListener('resize', () => {
    if (!rt.restoring && rt.view) {
      rt.view.resize()
      if (rt.manual || rt.reduced) rt.draw()
    }
  })
  document.addEventListener('visibilitychange', () => {
    rt.previous = 0
    rt.input.clear()
  })
}
