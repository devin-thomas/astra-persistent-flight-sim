import { dampness } from '../view/weather.ts'
import { Signals } from './signals.ts'
import { Tape, Playback, type FlightSession } from '../engine/archive.ts'
import { Ghost } from '../view/ghost.ts'
import { Playground } from '../experiments/loom.ts'
import { Registry } from '../experiments/registry.ts'
import { Sculpture } from '../experiments/sculpt.ts'
import { Score } from '../experiments/fields.ts'
import { Director, track } from '../experiments/director.ts'
import { Budget } from '../engine/quality.ts'
import { Stream, flightLevel } from '../providers/terrain.ts'
import { fixture, observe } from '../providers/sources.ts'
import type { Mode, Observation } from '../providers/contracts.ts'
import { graphics, readback, computeProbe, diagnostic, type Graphics } from '../view/render.ts'
import { View, standard, type CameraMode } from '../view/scene.ts'
import { Flight, original, type Setup } from '../engine/game.ts'
import { Input } from '../engine/input.ts'
import { FixedClock, STEP, HZ, type Command } from '../engine/sim.ts'
import { clamp } from '../engine/random.ts'

export class Runtime {
  signals = new Signals()
  playground = new Playground()
  registry = new Registry()
  director = new Director()
  score = new Score()
  sculpture = new Sculpture()
  constructor() {
    this.registry.lifecycle = (config) => {
      if (config.id === 'director') {
        this.director.start = this.flight.state.tick
        this.view.mode = 'director'
      }
      return () => {
        if (config.id === 'living') {
          this.showersAt = null
          if (this.view) this.view.clearRainStudies()
        }
        if (config.id === 'dream') this.score.stop()
        if (config.id === 'gpu') {
          this.playground.cancel()
          this.playground.panel = 0
        }
        if (config.id === 'director') {
          this.view.mode = 'chase'
          if (this.director.recorder) void this.director.end().catch(() => {})
        }
      }
    }
  }
  async still(): Promise<Blob> {
    this.draw()
    return new Promise((resolve, reject) =>
      this.g.canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Still capture unavailable'))),
        'image/png',
      ),
    )
  }
  stream = new Stream()
  mode: Mode = 'recorded'
  data: Observation = fixture('recorded', original.world.seed)
  fetching = false
  loading = new AbortController()
  dirtyTerrain = false
  // Visual-only preset. Not an observation, not included in shared sessions.
  showersAt: number | null = null
  visualWind() {
    if (!this.registry.activeIn('living')) return { east: 5.8, north: 2.3 }
    return this.playback?.data.inputs[this.playback.i]?.wind ?? this.registry.wind(this.data.payload.weather)
  }

  flight = new Flight(original, this.stream.sample)
  tape = new Tape(this.flight, this.stream)
  playback?: Playback
  ghost?: Ghost
  startGhost(s: FlightSession) {
    if (s.replay.path.length < 2) throw new Error('Record a longer flight before racing its ghost.')
    this.mode = 'recorded'
    this.load(s.config.setup)
    this.stream.choose('recorded', s.config.setup.world.center, s.replay.terrain[0]?.tiles ?? [])
    this.dirtyTerrain = true
    this.ghost = new Ghost(s.replay.path)
  }
  onData: () => void = () => {}
  setMode(mode: Mode) {
    this.showersAt = null
    this.view.clearRainStudies()
    this.mode = mode
    this.stream.choose(mode, this.flight.setup.world.center)
    if (!this.playback) this.tape.recordTerrain(this.flight.state.tick, this.stream)
    this.dirtyTerrain = true
    this.refresh()
  }
  refresh() {
    this.loading.abort()
    this.loading = new AbortController()
    const ctrl = this.loading,
      world = this.flight.setup.world
    this.data = fixture(this.mode === 'synthetic' ? 'synthetic' : 'recorded', world.seed)
    this.fetching = this.mode === 'live'
    if (!this.fetching) {
      this.onData()
      return
    }
    const station = /^[A-Z]{4} /.test(world.runway.name) ? world.runway.name.slice(0, 4) : 'KSAT'
    void observe(this.mode, world.seed, station, ctrl.signal)
      .then((o) => {
        if (ctrl.signal.aborted) return
        this.data = o
        this.fetching = false
        this.onData()
        if (Object.values(o.history).some((h) => h.error)) this.signals.push({ kind: 'error', value: 'data' })
        this.notice(
          Object.values(o.history).some((h) => h.error)
            ? 'Some sources unavailable. Recorded inputs remain active.'
            : 'Live feeds updated',
        )
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          this.fetching = false
          this.notice('Public data unavailable. Remaining on recorded inputs.')
        }
      })
  }

  g!: Graphics
  view!: View
  input = new Input()
  clock = new FixedClock()
  menu = true
  modal = false
  guidance = true
  stabilized = false
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  touch = matchMedia('(pointer: coarse)').matches
  budget = new Budget(this.touch || innerWidth < 700)
  quality = this.budget.levels
  safe() {
    this.registry.remove('gpu')
    this.budget.safe()
    this.quality = this.budget.levels
    this.rebuild()
    this.notice('Restored economy settings')
  }
  started = performance.now()
  previous = 0
  frameMs = 16.7
  frame = 0
  generation = 0
  restoring = false
  failed = false
  stopped = false
  connected = false
  sharedFrame = () => {}
  beforeTick = () => {}
  afterFrame = () => {}
  takeOver = () => {}
  manual = false
  activePanel = ''
  automated = false
  lastRender = 0
  lastTime = 0
  notice: (text: string) => void = () => {}
  onUpdate: () => void = () => {}
  onLoad: () => void = () => {}
  async init(forceGL: boolean) {
    if (location.search.includes('safe=1')) {
      this.budget.safe()
      this.quality = this.budget.levels
    }
    this.g = await graphics((reason) => {
      void this.recoverGraphics(reason)
    }, forceGL)
    this.g.mount(document.getElementById('root')!)
    this.view = new View(this.g, this.flight, this.quality)
    this.generation++
    this.draw()
  }
  async recoverGraphics(reason: string) {
    if (this.restoring || this.failed || this.stopped) return
    this.signals.push({ kind: 'error', value: 'render' })
    this.restoring = true
    this.budget.safe()
    this.quality = this.budget.levels
    this.input.clear()
    try {
      this.ghost?.root.removeFromParent()
      this.playground.cancel()
      this.sculpture.clear()
      this.view?.release()
      void this.g?.dispose().catch(() => {})
      await this.init(true)
      this.notice(reason + '. Restored at safe settings.')
    } catch {
      this.failed = true
      diagnostic(document.getElementById('root')!)
    } finally {
      this.restoring = false
      this.previous = 0
    }
  }
  load(config: Setup) {
    const nextStream = new Stream()
    nextStream.choose(this.mode, config.world.center)
    const next = new Flight(config, nextStream.sample)
    next.progress = this.flight.progress
    const v = this.view.replacement(next, this.quality)
    this.ghost?.dispose()
    this.ghost = undefined
    this.playground.cancel()
    this.sculpture.clear()
    this.view.release()
    this.flight.release()
    this.input.clear()
    this.automated = false
    this.clock.remainder = 0
    this.previous = 0
    this.stream.signal.abort()
    this.stream = nextStream
    this.stream.onChange = () => {
      this.dirtyTerrain = true
      if (!this.playback) this.tape.recordTerrain(this.flight.state.tick, this.stream)
    }
    this.showersAt = null
    this.flight = next
    this.view = v
    this.sculpture.focus = ''
    this.playback = undefined
    this.tape = new Tape(next, this.stream)
    this.director.start = 0
    this.refresh()
    this.onLoad()
  }
  rebuild() {
    const next = this.view.replacement(this.flight, this.quality)
    next.mode = this.view.mode
    next.pose = this.view.pose
    this.ghost?.root.removeFromParent()
    this.playground.cancel()
    this.sculpture.clear()
    this.view.release()
    this.view = next
  }
  camera(mode: CameraMode) {
    this.view.mode = mode
    this.notice(
      mode === 'orbit'
        ? 'Orbit · drag to turn, scroll to zoom'
        : mode[0].toUpperCase() + mode.slice(1) + ' camera',
    )
  }
  apply(c: Command) {
    this.flight.apply(c)
    if (c.type === 'reset' || c.type === 'recover') {
      this.input.clear()
      this.showersAt = null
      this.view.clearRainStudies()
      this.automated = false
      this.clock.remainder = 0
      this.playback = undefined
      this.tape = new Tape(this.flight, this.stream)
      this.director.start = this.flight.state.tick
    }
  }
  advance() {
    const s = this.flight.state
    if (s.paused) return
    if (this.playback) {
      if (!this.playback.step(this.flight, this.stream)) {
        this.playback = undefined
        s.paused = true
        this.notice('Replay complete')
      }
      return
    }
    if (s.phase === 'crashed') return
    this.beforeTick()
    if (s.paused) return
    const current = this.automated ? s.controls : this.input.sample(s.controls, STEP)
    const wind = this.registry.wind(this.data.payload.weather)
    this.tape.record(s, current, wind)
    const result = this.flight.activity.result
    this.flight.advance(current, wind)
    if (!result && this.flight.activity.result)
      this.signals.push({ kind: 'activity', value: this.flight.setup.activity })
    if (this.flight.state.phase === 'crashed') this.signals.push({ kind: 'error', value: 'impact' })
  }
  draw() {
    const t = (performance.now() - this.started) / 1000
    if (this.flight.setup.world.kind === 'earth') {
      const { x, z, y } = this.flight.state
      this.stream.request(this.flight.world.geo(x, z), flightLevel(y))
      if (this.dirtyTerrain) {
        this.view.rebuildTerrain()
        if (!this.playback) this.tape.recordTerrain(this.flight.state.tick, this.stream)
      }
    }
    this.dirtyTerrain = false
    const s = this.flight.state
    if (this.view.mode === 'director')
      this.view.pose = track(
        this.director.sequence,
        (s.tick - this.director.start) * STEP * this.registry.parameter('director'),
      )
    this.view.guidance = this.guidance
    this.view.stabilized = this.stabilized
    this.ghost?.update(this.view, s.tick)
    this.sculpture.paint(this)
    this.playground.render(this)
    this.score.respond(s, this.registry, this.menu || s.paused || this.modal || document.hidden)
    if (this.connected || this.playback || this.menu) this.view.clearRainStudies()
    const wet = dampness(this.playback ? null : this.showersAt, s.tick, HZ)
    const cover = Math.max(this.registry.darkness(this.data.payload.weather), wet * 0.763)
    this.view.draw(
      this.menu,
      t,
      this.reduced,
      cover,
      this.visualWind(),
      wet,
      this.sculpture.place || this.playground.surface
        ? () => {
            this.sculpture.place?.(this.sculpture.focus)
            this.playground.fit()
          }
        : undefined,
    )
    this.lastRender = t
  }
  async probe() {
    return {
      backend: this.g.backend,
      frame: await readback(this.g, this.view.scene, this.view.camera),
      compute: await computeProbe(this.g.device),
    }
  }
  loop = (now: number) => {
    if (this.failed || this.stopped) return
    requestAnimationFrame(this.loop)
    if (this.restoring || document.hidden || this.manual) {
      this.previous = 0
      return
    }
    const delta = this.previous ? now - this.previous : 0
    this.previous = now
    try {
      if (this.connected) {
        this.input.poll(Array.from(navigator.getGamepads?.() ?? []))
        this.sharedFrame()
      } else if (!this.menu && !this.modal && !this.flight.state.paused) {
        this.input.poll(Array.from(navigator.getGamepads?.() ?? []))
        if (this.automated && this.input.steering()) this.takeOver()
        this.clock.pump(clamp(delta / 1000, 0, 0.35), () => this.advance())
      }
      if (this.menu && this.reduced && now - this.lastTime < 360) return
      if (delta > 0) this.frameMs += 0.06 * (delta - this.frameMs)
      if (!this.modal && this.budget.sample(delta)) {
        this.quality = this.budget.levels
        this.rebuild()
      }
      if (this.budget.name === 'uncapped' && delta > 1500) this.safe()
      this.draw()
      this.frame++
      this.lastTime = now
      this.onUpdate()
      this.afterFrame()
    } catch (e) {
      console.error(e)
      void this.recoverGraphics('Rendering interrupted')
    }
  }
}
