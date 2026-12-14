// Crash probes live only inside the ephemeral same-origin test. Don't expose
// device-loss or renderer selection commands to an HTTP/Pilot client.
import { setPreference } from '../../src/app/signals.ts'
import { Runtime } from '../../src/app/runtime.ts'
import { automatic, Budget } from '../../src/engine/quality.ts'
import { patterns } from '../../src/experiments/loom.ts'
window.launch = async (backend) => {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
  // The lab has no aggregate-count endpoint. Opt out only in its temporary context.
  setPreference(false)
  const rt = new Runtime()
  rt.manual = true
  const notices = []
  rt.notice = (m) => notices.push(m)
  await rt.init(backend === 'webgl2')
  const g = rt.g
  const describe = () => ({
    backend: rt.g.backend,
    generation: rt.generation,
    restoring: rt.restoring,
    failed: rt.failed,
    tick: rt.flight.state.tick,
    css: [innerWidth, innerHeight],
    devicePixelRatio,
    canvas: [rt.g.canvas.width, rt.g.canvas.height],
    count: document.querySelectorAll('#sky').length,
    model: rt.budget.name,
    pixels: rt.budget.config.pixels,
    scale: rt.quality.scale,
    samples: rt.g.renderer.samples,
    feature: rt.g.features,
  })
  const cycles = async () => {
    const p = rt.playground,
      rows = []
    rt.menu = false
    rt.registry.set('gpu')
    rt.reduced = false
    const begin = rt.flight.state.tick
    const render = () => {
      p.render(rt)
      p.fit()
    }
    for (const grid of [96, 280]) {
      p.cancel()
      rt.quality = { ...rt.quality, grid }
      for (let pattern = 0; pattern < patterns.length; pattern++) {
        p.pattern = pattern
        const draws = []
        for (let n = 0; n < 4; n++) {
          rt.flight.advance()
          const work = window.countWork(),
            ts = performance.now()
          render()
          const submit = performance.now()
          const { gl } = p.surface
          if (!gl) throw Error('No independent GL field')
          const pixel = new Uint8Array(4)
          gl.readPixels(grid >> 1, grid >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          const fence = performance.now()
          const frame = p.surface.frame
          render()
          if (frame !== p.surface.frame) throw Error('Paused feedback advanced')
          draws.push({
            frame,
            submit: submit - ts,
            read: fence - submit,
            count: work.calls,
            pixel: [...pixel],
            error: gl.getError(),
          })
        }
        rows.push({ grid, pattern, label: patterns[pattern], draws })
      }
    }
    const old = p.surface
    const lost = new Promise((resolve) =>
      old.canvas.addEventListener('webglcontextlost', () => resolve(true), { once: true }),
    )
    const ext = old.gl.getExtension('WEBGL_lose_context')
    if (!ext) throw Error('WEBGL_lose_context unavailable')
    ext.loseContext()
    if (!(await Promise.race([lost, new Promise((r) => setTimeout(() => r(false), 6000))])))
      throw Error('No loss event')
    render()
    const fallback = {
      lost: old.lost,
      disposed: old.disposed,
      canvas: p.surface.label,
      frame: p.surface.frame,
      notices: [...notices],
      stage: describe(),
    }
    for (let i = 0; i < 3; i++) {
      rt.flight.advance()
      render()
    }
    fallback.updated = p.surface.frame
    rt.reduced = true
    rt.draw()
    const screenshot = rt.g.canvas.toDataURL().split(',')[1]
    const count = p.surface.frame
    rt.flight.advance()
    render()
    if (p.surface.frame !== count) throw Error('Reduced feedback advanced')
    rt.registry.remove('gpu')
    const released = !p.surface && !p.object && !rt.view.camera.getObjectByName('analysis field')
    rt.flight.advance()
    rt.draw()
    return { rows, fallback, released, begin, end: rt.flight.state.tick, screenshot }
  }
  const rotate = (custom = false) => {
    if (custom) {
      rt.budget.configure({ ...automatic, mode: 'economy', pixels: 0.91 })
      rt.quality = rt.budget.levels
      rt.rebuild()
    }
    rt.view.resize()
    rt.draw()
    return describe()
  }
  const breakDevice = () => {
    const work = window.countWork()
    const before = describe()
    // Immediately after a fresh allocation/upload sequence, without a fence.
    rt.budget.configure({ ...automatic, mode: 'economy', pixels: 0.93 })
    rt.quality = rt.budget.levels
    rt.rebuild()
    rt.draw()
    const requested = describe()
    if (g.device) g.device.destroy()
    else g.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
    return { before, requested, work }
  }
  const finish = () => {
    if (rt.failed || rt.restoring || rt.g === g) throw Error('No fresh device')
    const old = describe()
    rt.flight.advance()
    rt.draw()
    return { old, next: describe(), notices, frame: rt.g.canvas.toDataURL().split(',')[1] }
  }
  const thresholds = () => {
    const b = new Budget(),
      events = []
    for (const [n, ms] of [
      [34, 28],
      [1, 28],
      [210, 15],
      [239, 15],
      [1, 15],
    ]) {
      let changed = 0
      for (let i = 0; i < n; i++) if (b.sample(ms)) changed++
      events.push({ n, ms, changed, mode: b.name, fast: b.fast, slow: b.slow, cooldown: b.cooldown })
    }
    b.configure({ ...automatic, mode: 'enhanced' })
    for (let i = 0; i < 500; i++) if (b.sample(50)) throw Error('Manual mode overridden')
    return { events, held: b.name }
  }
  window.lab = {
    describe,
    cycles,
    rotate,
    breakDevice,
    finish,
    thresholds,
    dispose: async () => {
      rt.stopped = true
      rt.playground.cancel()
      rt.sculpture.clear()
      rt.view.release()
      rt.flight.release()
      await rt.g.dispose()
    },
  }
  return describe()
}
