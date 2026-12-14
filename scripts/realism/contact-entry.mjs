// FLT-072: offline only. No AudioContext, playback, network, vibration,
// microphone permission, live room, global listener or production import.
import { Flight, original } from '../../src/engine/game.ts'
import { HZ } from '../../src/engine/sim.ts'
import { hop } from '../../src/engine/commands.ts'
import { stroke } from '../../src/view/optics.ts'
import { random } from '../../src/engine/random.ts'
function impact() {
  const f = new Flight({ ...original, start: 'runway', activity: 'landing' })
  const samples = []
  let recorded
  while (f.state.tick < 4785) {
    const s = f.state,
      t = s.tick
    f.advance({ ...s.controls, ...hop[t < 2220 ? 3 : t < 4680 ? 5 : 7].value })
    if (f.state.tick === t) throw Error('Stopped before landing')
    if (f.state.touchdown && !recorded) recorded = { ...f.state.touchdown }
    if (f.state.tick >= 4630) samples.push({ tick: f.state.tick, stroke: stroke('prop', f.state) })
  }
  f.release()
  return { recorded, samples }
}
function bus() {
  let armed = false,
    expires = false,
    events = 0,
    last = -1
  const marks = []
  return {
    edge(name, tick) {
      if (name === 'allow' && !expires) armed = true
      if (['denied', 'mute', 'hidden', 'seek', 'pause', 'takeover', 'disconnect'].includes(name))
        armed = false
      if (name === 'disconnect') expires = true
      if (name === 'impact' && armed && last !== tick) {
        last = tick
        events++
      }
      marks.push({ name, tick, armed, events })
    },
    marks,
  }
}
const operations = ['denied', 'mute', 'hidden', 'seek', 'pause', 'takeover', 'disconnect']
const rate = 48000,
  N = rate
async function render(mode, trigger) {
  const ctx = new OfflineAudioContext(2, N, rate)
  const master = ctx.createGain()
  master.connect(ctx.destination)
  const air = ctx.createBiquadFilter()
  air.type = 'lowpass'
  air.frequency.value = mode === 'cabin' ? 730 : 5200
  const gain = ctx.createGain()
  gain.gain.value = mode === 'cabin' ? 0.42 : 1
  air.connect(gain).connect(master)
  const shapes = [],
    rng = random(1773)
  function noise(count) {
    const b = ctx.createBuffer(1, count, rate)
    const a = b.getChannelData(0)
    for (let i = 0; i < count; i++) a[i] = 2 * rng() - 1
    const source = ctx.createBufferSource()
    source.buffer = b
    return source
  }
  const at = trigger
  if (mode !== 'muted' && mode !== 'impact') {
    const steady = ctx.createGain()
    steady.gain.value = 0.042
    const source = noise(N)
    source.connect(steady).connect(air)
    source.start()
    const engine = ctx.createOscillator()
    engine.type = 'triangle'
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    const level = ctx.createGain(),
      pan = ctx.createStereoPanner()
    for (let i = 0; i <= 24; i++) {
      const t = i / 24,
        d = Math.hypot((t - 0.45) * 138, 16)
      const falloff = Math.min(1, (16 * 16) / (d * d))
      const p = Math.tanh((t - 0.45) * 7)
      const a = 0.038 * falloff
      shapes.push({ t, d, p, a })
      level.gain.linearRampToValueAtTime(a, t)
      pan.pan.linearRampToValueAtTime(p, t)
      filter.frequency.linearRampToValueAtTime(330 + 1700 * falloff, t)
      engine.frequency.linearRampToValueAtTime(133 - 22 * p, t)
    }
    engine.connect(filter).connect(level).connect(pan).connect(air)
    engine.start()
    engine.stop(0.98)
  }
  const envelope = [
    [0, 0],
    [0.006, 0.19],
    [0.024, 0.115],
    [0.088, 0.033],
    [0.175, 0],
  ]
  if (mode !== 'muted') {
    const tyre = noise(Math.ceil(rate * 0.18)),
      cut = ctx.createBiquadFilter(),
      amp = ctx.createGain()
    cut.type = 'lowpass'
    cut.frequency.setValueAtTime(1480, at)
    cut.frequency.exponentialRampToValueAtTime(190, at + 0.17)
    amp.gain.setValueAtTime(0, 0)
    for (const [dt, v] of envelope) amp.gain.linearRampToValueAtTime(v, at + dt)
    tyre.connect(cut).connect(amp).connect(air)
    tyre.start(at)
  }
  if (mode === 'hidden') {
    master.gain.setValueAtTime(1, 0.55)
    master.gain.linearRampToValueAtTime(0, 0.56)
  }
  const rendered = await ctx.startRendering()
  const [l, r] = [0, 1].map((i) => rendered.getChannelData(i))
  let peak = 0,
    first = null,
    ending = 0,
    energy = 0,
    lr = 0
  const bins = []
  for (let i = 0; i < N; i++) {
    const v = Math.max(Math.abs(l[i]), Math.abs(r[i]))
    peak = Math.max(peak, v)
    if (v > 1e-7 && first === null) first = i
    if (i > 0.57 * rate) ending = Math.max(ending, v)
    lr += Math.abs(l[i] - r[i])
    energy += v * v
    if ((i + 1) % 480 === 0) {
      bins.push(Math.sqrt(energy / 480))
      energy = 0
    }
  }
  return { mode, first, ending, peak, stereoDifference: lr / N, bins, shapes, envelope, rate }
}
window.launch = async () => {
  const { recorded, samples } = impact()
  const origin = recorded.tick - 30,
    at = (recorded.tick - origin) / HZ
  window.lab = {
    async execute() {
      const states = []
      for (const name of operations) {
        const b = bus()
        b.edge('impact', recorded.tick - 1)
        b.edge('allow', recorded.tick - 1)
        b.edge('allow', recorded.tick - 1)
        b.edge(name, recorded.tick)
        b.edge('impact', recorded.tick)
        b.edge('allow', recorded.tick + 1)
        b.edge('impact', recorded.tick + 1)
        b.edge('impact', recorded.tick + 1)
        states.push({ name, marks: b.marks })
      }
      const channels = []
      for (const mode of ['muted', 'impact', 'outside', 'cabin', 'hidden'])
        channels.push(await render(mode, at))
      return { recorded, samples, hz: HZ, origin, at, states, channels }
    },
    dispose() {},
  }
  return {
    backend: typeof OfflineAudioContext === 'function' ? 'offline' : 'unsupported',
    haptics: 'vibrate' in navigator,
  }
}
