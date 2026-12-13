import { z } from 'zod'
import { el, button } from './html.ts'
import type { Runtime } from './runtime.ts'
import { StateSchema } from '../engine/archive.ts'
import { Controls } from '../engine/sim.ts'
import { clamp, rad } from '../engine/random.ts'

const packet = z.strictObject({
  state: StateSchema,
  scale: z.number(),
  allowed: z.boolean(),
  name: z.string(),
})
const trim = Controls.pick({ trim: true, assist: true }).partial()
export class Companion {
  rt: Runtime
  port?: MessagePort
  child?: Window
  expiry = 0
  interval = 0
  ready = false
  constructor(rt: Runtime) {
    this.rt = rt
    window.addEventListener('message', (e) => {
      if (
        !this.child ||
        this.ready ||
        e.origin !== location.origin ||
        e.source !== this.child ||
        e.data !== 'astra.instruments.ready'
      )
        return
      const channel = new MessageChannel()
      this.port = channel.port1
      this.ready = true
      this.port.onmessage = (event) => {
        if (event.data === 'leave') {
          this.close()
          return
        }
        const parsed = trim.safeParse(event.data)
        if (!parsed.success || !this.allowed()) return
        this.rt.apply({ type: 'controls', value: parsed.data })
      }
      this.child.postMessage('astra.instruments.port', location.origin, [channel.port2])
      this.interval = window.setInterval(() => this.tick(), 125)
      this.tick()
    })
    window.addEventListener('pagehide', () => this.close())
  }
  get status() {
    return !this.child
      ? 'Unpaired'
      : !this.ready
        ? 'Opening'
        : this.allowed()
          ? 'Trim granted'
          : 'Instruments only'
  }
  allowed() {
    return !!(
      this.ready &&
      this.child &&
      !this.child.closed &&
      !this.rt.connected &&
      !this.rt.playback &&
      this.expiry > Date.now()
    )
  }
  open() {
    this.close()
    const child = window.open(
      location.origin + location.pathname + '?companion=1',
      '_blank',
      'popup,width=650,height=660',
    )
    if (!child) throw new Error('Allow a second window for this site, then reopen Split Cockpit.')
    this.child = child
  }
  tick() {
    if (this.child?.closed || !this.rt.registry.activeIn('split')) {
      this.close()
      return
    }
    const f = this.rt.flight
    this.port?.postMessage({
      state: f.state,
      scale: this.rt.registry.parameter('split'),
      name: f.aircraft.name,
      allowed: this.allowed(),
    })
  }
  grant() {
    if (!this.ready || this.rt.connected || this.rt.playback)
      throw new Error('Open the local cockpit during solo flight first.')
    this.expiry = Date.now() + 300000
    this.tick()
  }
  revoke() {
    this.expiry = 0
    this.tick()
  }
  close() {
    clearInterval(this.interval)
    this.ready = false
    this.expiry = 0
    this.port?.postMessage('disconnected')
    this.port?.close()
    this.port = undefined
    this.child = undefined
  }
}
export function splitPanel(c: Companion) {
  return (
    '<h3>On this device</h3><p>Open another window for live instruments. Only this window can grant trim and assist, for five minutes or until revoked.</p>' +
    '<p id="companionState">' +
    c.status +
    '</p><div class="row">' +
    button('pair:open', 'Open instruments', 'accent') +
    button('pair:grant', 'Grant trim') +
    button('pair:revoke', 'Revoke trim') +
    button('pair:close', 'Disconnect window') +
    '</div>'
  )
}
export function companionScreen() {
  document.title = 'Astra · Instruments'
  el('root').innerHTML =
    '<main class="companion"><section><p class="caption">Astra / Split Cockpit</p><h1 id="coupled">Pairing…</h1><div class="horizon"><div id="skyline"></div><b>⌁</b></div>' +
    '<div class="ticks">' +
    ['Knots', 'AGL ft', 'Heading', 'V/S fpm', 'Power', 'Trim']
      .map((name, i) => '<div><small>' + name + '</small><strong id="meter' + i + '">··</strong></div>')
      .join('') +
    '</div>' +
    '<p role="status" id="rights">Open Split Cockpit in the flight deck.</p><div class="row" id="companionButtons" hidden>' +
    button('minus', 'Trim −') +
    button('plus', 'Trim +') +
    button('assist', 'Toggle assist') +
    '</div>' +
    button('detach', 'Disconnect') +
    '</section></main>'
  let channel: MessagePort | undefined,
    received = 0,
    controls = { trim: 0, assist: true }
  const detach = () => {
    channel?.postMessage('leave')
    channel?.close()
    channel = undefined
    el('coupled').textContent = 'Disconnected'
    el('rights').textContent = 'Reopen instruments from the flight deck.'
    el('companionButtons').hidden = true
  }
  const update = (event: MessageEvent) => {
    if (event.data === 'disconnected') {
      detach()
      return
    }
    const data = packet.safeParse(event.data)
    if (!data.success) return
    received = performance.now()
    const { state: s, scale, name, allowed } = data.data
    controls = s.controls
    el('coupled').textContent = name
    el('skyline').style.transform = 'rotate(' + s.bank / rad + 'deg) translateY(' + s.pitch * 150 + 'px)'
    const values = [
      s.speed * 1.943844,
      s.agl * 3.28084,
      Math.round(360 + s.heading / rad) % 360,
      s.velocity.y * 196.85,
      s.controls.throttle * 100,
      s.controls.trim * 100,
    ]
    values.forEach((v, i) => {
      el('meter' + i).textContent = Math.round(v) + (i >= 4 ? '%' : i === 2 ? '°' : '')
    })
    el('root').style.setProperty('--scale', String(clamp(scale, 0.65, 1.4)))
    el('rights').textContent =
      (allowed ? 'Trim granted' : 'Instruments only') +
      ' · tick ' +
      s.tick +
      ' · assist ' +
      (s.controls.assist ? 'on' : 'off')
    el('companionButtons').hidden = !allowed
  }
  window.addEventListener('message', (e) => {
    if (
      channel ||
      e.origin !== location.origin ||
      e.source !== window.opener ||
      e.data !== 'astra.instruments.port' ||
      !e.ports[0]
    )
      return
    channel = e.ports[0]
    channel.onmessage = update
  })
  document.addEventListener('click', (e) => {
    const action = (e.target as HTMLElement).dataset.action
    if (action === 'detach') return detach()
    if (action === 'assist') channel?.postMessage({ assist: !controls.assist })
    if (action === 'plus' || action === 'minus')
      channel?.postMessage({ trim: clamp(controls.trim + (action === 'plus' ? 0.05 : -0.05), -1, 1) })
  })
  setInterval(() => {
    if (channel && received && performance.now() - received > 4000) {
      el('rights').textContent = 'Signal lost · controls suspended'
      el('companionButtons').hidden = true
    }
  }, 800)
  window.addEventListener('pagehide', detach)
  if (window.opener) window.opener.postMessage('astra.instruments.ready', location.origin)
  else detach()
}
