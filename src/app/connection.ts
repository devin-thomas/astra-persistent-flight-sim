import type { UI } from './ui.ts'
import { type Runtime } from './runtime.ts'
import { snapshot, restore } from './locker.ts'
import { type FlightSession } from '../engine/archive.ts'
import { type Action } from '../engine/commands.ts'
import { Snapshot, interpolate, newer, isPilot, type AircraftSnapshot } from '../engine/session.ts'
import { Formation } from '../view/formation.ts'
import { Flight } from '../engine/game.ts'
import { View } from '../view/scene.ts'
import { Stream } from '../providers/terrain.ts'
import { ApiError, rpc } from './rpc.ts'
import { asDataURI } from './agent.ts'
import { track } from '../experiments/director.ts'
import { clamp } from '../engine/random.ts'
import { el } from './html.ts'

async function sceneFrame(rt: Runtime, a: AircraftSnapshot) {
  // Render only the authorized virtual scene. Never capture the browser, DOM, camera or microphone.
  const buffer = document.createElement('canvas'),
    canvas = rt.g.canvas
  const scale = Math.min(1, 760 / Math.max(canvas.width, canvas.height))
  buffer.width = Math.max(1, Math.round(canvas.width * scale))
  buffer.height = Math.max(1, Math.round(canvas.height * scale))
  const stream = new Stream()
  stream.choose('recorded', a.setup.world.center)
  const f = new Flight(a.setup, stream.sample)
  f.state = structuredClone(a.state)
  const view = new View(rt.g, f, rt.quality)
  try {
    view.mode = a.camera.mode
    if (a.camera.pose) view.pose = a.camera.pose
    if (a.camera.mode === 'director' && a.camera.track)
      view.pose = track(a.camera.track, (f.state.tick - a.camera.start) / 120)
    view.draw(false, 0, true)
    buffer.getContext('2d')!.drawImage(canvas, 0, 0, buffer.width, buffer.height)
  } finally {
    view.release()
    f.release()
    rt.draw()
  }
  return asDataURI(
    await new Promise<Blob>((resolve, reject) =>
      buffer.toBlob((b) => (b ? resolve(b) : reject(new Error('Capture failed'))), 'image/png'),
    ),
  )
}

export class Connection {
  ui: UI
  rt: Runtime
  client = crypto.randomUUID()
  fresh?: Snapshot
  prior?: Snapshot
  saved?: FlightSession
  formation = new Formation()
  generation = 0
  epoch = ''
  arrival = 0
  timeout = 0
  cameraVersion = -1
  sending = false
  inputTime = 0
  frameRequest = ''
  note = 'Solo'
  redraw = () => {}
  constructor(ui: UI) {
    this.ui = ui
    this.rt = ui.rt
    this.rt.sharedFrame = () => this.frame()
    window.addEventListener('pagehide', () => this.abandon())
  }
  async start(alias: string, room?: string) {
    if (this.fresh || this.sending) throw new Error('Finish the current connection first.')
    const rt = this.rt
    if (rt.playback) throw new Error('Stop playback before connecting.')
    this.sending = true
    try {
      const payload = room
        ? { action: 'join', alias, client: this.client, room }
        : { action: 'create', alias, client: this.client, setup: rt.flight.setup }
      const s = Snapshot.parse(await rpc('room', payload))
      if (this.fresh) return
      this.saved = snapshot(rt, 'Return to solo')
      this.ui.pilot.stop()
      this.ui.companion.close()
      rt.connected = true
      rt.mode = 'recorded'
      rt.registry.clear()
      this.accept(s)
      this.ui.fly()
      this.loop()
      rt.signals.push({ kind: 'connection', value: 'entered' })
    } finally {
      this.sending = false
    }
  }
  accept(s: Snapshot) {
    if (!newer(this.fresh, s)) return
    const previous = this.fresh,
      rt = this.rt
    const focus = s.aircraft.find((x) => x.id === s.grant.craft)!
    this.prior = previous
    this.fresh = s
    this.arrival = performance.now()
    const staff = (s: Snapshot) =>
      s.members.map((m) => m.id + ':' + m.role + ':' + m.online + ':' + m.craft).join(',')
    const staffChanged = !previous || staff(previous) !== staff(s) || previous.grant.id !== s.grant.id
    if (this.epoch !== focus.epoch) {
      this.epoch = focus.epoch
      this.cameraVersion = -1
      this.formation.dispose()
      rt.load(focus.setup)
    }
    if (!previous || previous.grant.id !== s.grant.id) rt.input.clear()
    if (this.note === 'Signal interrupted') rt.signals.push({ kind: 'connection', value: 'returned' })
    this.note = s.grant.role + ' · ' + s.aircraft.length + ' aircraft'
    if (this.cameraVersion !== focus.camera.version) {
      this.cameraVersion = focus.camera.version
      rt.view.mode = focus.camera.mode
      if (focus.camera.pose) rt.view.pose = focus.camera.pose
      if (focus.camera.track) rt.director.sequence = focus.camera.track
      rt.director.start = focus.camera.start
    }
    const controls = [{ v: 1, id: 'skies', value: rt.registry.parameter('skies') }]
    if (rt.registry.activeIn('split') || rt.activePanel === 'studio:split')
      controls.push({ v: 1, id: 'split', value: rt.registry.parameter('split') })
    if (rt.registry.activeIn('pilot') || rt.activePanel === 'studio:pilot')
      controls.push({ v: 1, id: 'pilot', value: rt.registry.parameter('pilot') })
    rt.registry.restore([...focus.composition, ...controls])
    if (staffChanged) this.redraw()
    this.frame()
  }
  frame() {
    const now = performance.now(),
      s = this.fresh,
      p = this.prior
    if (!s) return
    const id = s.grant.craft,
      b = s.aircraft.find((a) => a.id === id)!,
      a = p?.aircraft.find((a) => a.id === id)
    const t =
      (now - this.arrival) / Math.max(1, Math.min(600, s.serverTime - (p?.serverTime ?? s.serverTime)))
    const rt = this.rt,
      f = rt.flight
    Object.assign(f.state, interpolate(a, b, t))
    Object.assign(f.activity, b.run, { visited: new Set(b.run.visited) })
    if (!b.run.result) f.activity.update(f.world, f.state)
    else {
      f.activity.target = null
      f.activity.title = 'Activity complete · ' + b.run.result.value.toFixed(2) + ' ' + b.run.result.unit
    }
    this.formation.update(rt.view, s, p, id, t, rt.registry.parameter('skies'))
    const desc = el('read_skies')
    if (desc) {
      const peers = s.aircraft.filter((a) => a.id !== id).map((a) => a.setup.aircraft.name)
      desc.textContent =
        this.note +
        '\n' +
        (s.host === s.me ? 'Host · ' : '') +
        'tick ' +
        b.state.tick +
        (peers.length ? '\nLive: ' + peers.join(', ') : '')
    }
    const badge = el('connection')
    if (badge) badge.textContent = this.note + ' · ' + b.state.tick
  }
  async send(action: string, params: Record<string, unknown> = {}) {
    const s = this.fresh
    if (!s) throw new Error('No shared session')
    if (this.sending) throw new Error('Waiting for the previous change. Try again.')
    this.sending = true
    const gen = this.generation
    try {
      const out = await rpc('room', { ...params, action, room: s.room, client: this.client, seq: s.next })
      if (this.generation !== gen) return
      if (action === 'close' || action === 'leave') {
        this.disconnect()
        return
      }
      this.accept(Snapshot.parse(out))
    } finally {
      this.sending = false
    }
  }
  async do(command: Action) {
    const grant = this.fresh?.grant.id
    await this.send('do', { grant, command })
  }
  async loop() {
    const s = this.fresh,
      gen = this.generation,
      rt = this.rt
    if (!s) return
    let delay = 180
    try {
      if (!this.sending) {
        const req = s.capture
        if (req && this.frameRequest !== req.id) {
          const craft = s.aircraft.find((a) => a.id === req.craft)
          if (craft) {
            const image = await sceneFrame(rt, craft)
            if (gen !== this.generation) return
            await this.send('frame', { request: req.id, image })
            this.frameRequest = req.id
          }
        } else {
          let dirty = false
          const now = performance.now()
          const elapsed = clamp((now - this.inputTime) / 1000, 0, 0.45)
          this.inputTime = now
          if (isPilot(s.grant.role) && !rt.modal && !document.hidden && !rt.flight.state.paused) {
            const old = s.aircraft.find((x) => x.id === s.grant.craft)!.state.controls
            const value = rt.input.sample(old, elapsed)
            if (JSON.stringify(value) !== JSON.stringify(old)) {
              await this.do({ type: 'controls', value })
              dirty = true
              delay = 80
            }
          }
          if (!dirty) {
            const result = await rpc('room', { action: 'sync', room: s.room, client: this.client })
            if (gen === this.generation) this.accept(Snapshot.parse(result))
          }
        }
      }
    } catch (e) {
      if (gen !== this.generation) return
      if (this.note !== 'Signal interrupted') rt.signals.push({ kind: 'connection', value: 'lost' })
      this.note = 'Signal interrupted'
      delay = 800
      if (
        (e instanceof ApiError && [401, 403, 404, 410].includes(e.status)) ||
        performance.now() - this.arrival > 14000
      ) {
        this.disconnect('Signal lost. Solo flight restored. Rejoin as spectator.')
        return
      }
    } finally {
      if (this.generation === gen && this.fresh)
        this.timeout = window.setTimeout(() => void this.loop(), delay)
    }
  }
  abandon() {
    const s = this.fresh
    if (s)
      void fetch('/api/flight?op=room', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ action: 'leave', room: s.room, client: this.client, seq: s.next }),
      }).catch(() => {})
    this.disconnect()
  }
  disconnect(reason = 'Solo flight restored') {
    if (!this.fresh) return
    const rt = this.rt
    this.generation++
    clearTimeout(this.timeout)
    this.fresh = undefined
    this.prior = undefined
    rt.signals.push({ kind: 'connection', value: 'left' })
    this.note = 'Solo'
    this.epoch = ''
    this.formation.dispose()
    rt.connected = false
    this.ui.close()
    if (this.saved) {
      const s = this.saved
      this.saved = undefined
      restore(rt, s)
      this.ui.fly()
    }
    rt.notice(reason)
  }
}
