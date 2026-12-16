import { wetShot, wetWind } from './wet-show.ts'
import { Envelope, describe, hop, type LocalAction } from '../engine/commands.ts'
import { neutral } from '../engine/sim.ts'
import { compose, flyCard } from './postcard.ts'
import { snapshot, restore } from './locker.ts'
import type { Runtime } from './runtime.ts'
import type { UI } from './ui.ts'
import { button } from './html.ts'

export const asDataURI = async (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error('Capture failed'))
    r.readAsDataURL(blob)
  })
type Event = {
  type: 'command' | 'telemetry' | 'takeover' | 'complete' | 'error'
  tick: number
  data: unknown
}
type Reply =
  | { ok: true; seq: number; value: unknown }
  | { ok: false; seq: number; error: { code: string; detail: string } }
const failure = (seq: number, code: string, detail: string): Reply => ({
  ok: false,
  seq,
  error: { code, detail },
})
export function telemetry(rt: Runtime) {
  const { flight: f } = rt
  return structuredClone({
    state: f.state,
    setup: f.setup,
    geo: f.world.geo(f.state.x, f.state.z),
    result: f.activity.result,
    target: f.activity.target,
    mode: rt.mode,
    camera: rt.view.mode,
    experiments: rt.registry.snapshot(),
    backend: rt.g.backend,
  })
}
export class Pilot {
  rt: Runtime
  ui: UI
  n = 0
  listeners = new Set<(event: Event) => void>()
  last = 0
  timer = 0
  script: 'hop' | 'bank' | 'wet' | null = null
  private shotDistance = 0
  busy = false
  generation = 0
  constructor(ui: UI) {
    this.ui = ui
    this.rt = ui.rt
    ui.rt.beforeTick = () => this.perform()
    ui.rt.afterFrame = () => {
      if (this.listeners.size && performance.now() - this.last > 100) {
        this.last = performance.now()
        this.emit('telemetry', telemetry(this.rt))
      }
    }
    ui.rt.takeOver = () => this.stop()
    const api = {
      describe: () => structuredClone({ ...describe(), next: this.n + 1 }),
      execute: (input: unknown) => this.execute(input),
      subscribe: (fn: (event: Event) => void) => {
        if (typeof fn !== 'function') throw new TypeError('Expected listener')
        this.listeners.add(fn)
        return () => this.listeners.delete(fn)
      },
      cancel: () => this.stop(),
    }
    Object.defineProperty(window, 'astra', { value: Object.freeze(api), enumerable: true })
  }
  emit(type: Event['type'], data: unknown) {
    for (const f of this.listeners)
      try {
        f({ type, tick: this.rt.flight.state.tick, data: structuredClone(data) })
      } catch {
        /* Subscribers do not own simulation. */
      }
  }
  stop() {
    this.generation++
    this.script = null
    const rt = this.rt
    if (rt.automated && !rt.playback)
      rt.apply({ type: 'controls', value: neutral(rt.flight.state.controls.throttle) })
    rt.automated = false
    rt.manual = false
    rt.previous = 0
    this.emit('takeover', null)
  }
  private frame(tick: number) {
    const rt = this.rt
    if (
      !this.shotDistance ||
      rt.view.mode !== 'orbit' ||
      rt.view.pose.distance !== this.shotDistance ||
      rt.showersAt === null
    ) {
      this.shotDistance = 0
      return
    }
    rt.view.pose = wetShot(tick, innerWidth / innerHeight, rt.reduced)
    this.shotDistance = rt.view.pose.distance
  }
  begin(kind: 'hop' | 'bank' | 'wet') {
    this.stop()
    const rt = this.rt,
      amount = rt.registry.parameter('pilot')
    rt.registry.clear()
    rt.mode = 'recorded'
    const launch = hop[1]
    if (launch.type !== 'load') return
    rt.load(kind !== 'bank' ? launch.setup : { ...launch.setup, start: 'air', activity: 'free' })
    rt.registry.set('pilot', amount)
    if (kind === 'wet') {
      rt.registry.set('living', wetWind)
      rt.showersAt = 0
      rt.view.rainMode = rt.quality.resolution >= 100 ? 'both' : 'glass'
      rt.view.sprayEnabled = !rt.reduced && rt.quality.resolution >= 100
      rt.view.mode = 'orbit'
      rt.view.pose = wetShot(0, innerWidth / innerHeight, rt.reduced)
      this.shotDistance = rt.view.pose.distance
    } else rt.registry.set('anatomy')
    this.script = kind
    rt.automated = true
    this.ui.fly()
  }
  perform() {
    const rt = this.rt,
      s = rt.flight.state
    if (!this.script) return
    if (!rt.automated || !rt.registry.activeIn('pilot')) {
      this.stop()
      return
    }
    if (this.script === 'wet') this.frame(s.tick)
    if (this.script !== 'bank') {
      const next = s.tick === 0 ? hop[3] : s.tick === 2220 ? hop[5] : s.tick === 4680 ? hop[7] : null
      if (next?.type === 'controls') rt.apply(next)
      if (s.tick >= 7080) {
        const result = rt.flight.activity.result
        this.stop()
        rt.apply({ type: 'pause', value: true })
        this.emit('complete', result)
      }
    } else {
      const roll = Math.sin(s.tick / 300) * 0.26 * rt.registry.parameter('pilot')
      rt.apply({ type: 'controls', value: { roll } })
      if (s.tick >= 3000) {
        this.stop()
        this.emit('complete', 'bank')
      }
    }
  }
  async execute(input: unknown): Promise<Reply> {
    const msg = Envelope.safeParse(input)
    if (!msg.success)
      return failure(
        0,
        'INVALID',
        msg.error.issues
          .slice(0, 5)
          .map((i) => i.path.join('.') + ': ' + i.message)
          .join('; '),
      )
    const { seq, command: c } = msg.data
    if (seq !== this.n + 1) return failure(seq, 'SEQUENCE', 'Expected ' + (this.n + 1))
    if (this.busy && c.type !== 'cancel')
      return failure(seq, 'BUSY', 'Wait for the pending action or cancel.')
    if (this.rt.connected && c.type !== 'telemetry' && c.type !== 'capture')
      return failure(
        seq,
        'AUTHORITY',
        'Use the shared session grant, or disconnect before changing solo state.',
      )
    this.n = seq
    if (c.type === 'cancel') {
      this.stop()
      return { ok: true, seq, value: { cancelled: true } }
    }
    this.busy = true
    const generation = this.generation
    try {
      const value = await this.action(c, generation)
      if (this.generation !== generation) return failure(seq, 'CANCELLED', 'Control returned to the pilot.')
      this.emit('command', { seq, command: c.type })
      return { ok: true, seq, value }
    } catch (e) {
      this.emit('error', { seq, command: c.type })
      return failure(seq, 'STATE', e instanceof Error ? e.message : 'Command failed')
    } finally {
      this.busy = false
    }
  }
  async action(c: LocalAction, token: number) {
    const ui = this.ui,
      rt = this.rt
    const current = rt.flight.setup
    if (c.type === 'telemetry') return telemetry(rt)
    if (c.type === 'capture') return { image: await asDataURI(await rt.still()), tick: rt.flight.state.tick }
    this.script = null
    switch (c.type) {
      case 'postcard': {
        const card = compose(rt, c.index)
        if (c.fly) flyCard(ui, card)
        return card
      }
      case 'load':
      case 'world':
      case 'aircraft':
        rt.load(
          c.type === 'load'
            ? c.setup
            : c.type === 'world'
              ? { ...current, world: c.world, departure: undefined }
              : { ...current, aircraft: c.aircraft },
        )
        break
      case 'experiment':
        if (c.enabled) rt.registry.set(c.id, c.value)
        else rt.registry.remove(c.id)
        break
      case 'camera':
        rt.camera(c.mode)
        if (c.pose) rt.view.pose = c.pose
        break
      case 'track':
        rt.director.sequence = c.sequence
        rt.director.start = rt.flight.state.tick
        rt.registry.set('director')
        rt.camera('director')
        break
      case 'replay':
        if (c.operation === 'read') return structuredClone(rt.tape.data)
        if (!rt.tape.data.inputs.length) throw new Error('Record a flight before replay.')
        restore(rt, snapshot(rt, 'Replay'), true)
        ui.fly()
        break
      case 'clock':
        rt.manual = c.manual
        rt.previous = 0
        break
      case 'start':
        ui.fly()
        break
      case 'advance': {
        if (!rt.manual || rt.menu || rt.modal)
          throw new Error('Start flight and select the manual clock before stepping.')
        for (let i = 0; i < c.ticks; i++) {
          if (token !== this.generation) return
          if (rt.flight.state.paused || rt.flight.state.phase === 'crashed') break
          rt.advance()
          if (i % 2048 === 2047) await new Promise<void>((resolve) => setTimeout(resolve, 0))
        }
        rt.draw()
        rt.onUpdate()
        this.emit('telemetry', telemetry(rt))
        break
      }
      case 'controls':
        if (rt.playback) throw new Error('Stop playback first.')
        rt.automated = true
        rt.apply(c)
        break
      case 'cancel':
        this.stop()
        break
      default:
        rt.apply(c)
    }
    if (rt.manual && c.type !== 'advance') {
      rt.draw()
      rt.onUpdate()
    }
    return telemetry(rt)
  }
}
export const pilotPanel = () =>
  '<p>The Northpoint hop lifts off, climbs to 52 m, lands on the same runway, then brakes to a stop. The turn study uses the demo bank slider. Both replace the current flight. Move the stick or press an axis key to take over.</p><div class="row">' +
  button('agent:hop', 'Run Northpoint hop', 'accent') +
  button('agent:bank', 'Turn study') +
  button('agent:stop', 'Take over') +
  '</div><p>For a scripted flight, call <code>window.astra.describe()</code> or open the <a href="/agent.html" target="_blank" rel="noopener">command manual</a>.</p>'
