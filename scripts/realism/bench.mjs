// Run this same file (and harness) from BOTH checkouts. Use --order 0/1 per
// pair, alternating which checkout runs first. No readPixels, PNG or video.
// These are fenced software batches, not a hardware frame rate or GPU timers.
import { open, digest } from './harness.mjs'
import { shots } from './shots.mjs'
import { run, out } from '../runner.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.split('=')[1] ?? v
const profile = arg('profile', 'balanced'),
  backend = arg('backend', 'webgl2'),
  size = { width: +arg('width', 760), height: +arg('height', 480) },
  warm = +arg('warm', 60),
  count = +arg('count', 240),
  tag = arg('tag', 'single')
const path = out + '/realism/bench'
mkdirSync(path, { recursive: true })
await run(async (browser, origin) => {
  const t = performance.now()
  const { page, load, adapter, close } = await open(browser, origin, backend, size, profile)
  const start = performance.now() - t
  const shot = shots.find((x) => x.id === arg('shot', 'tour-prop'))
  const a = performance.now()
  const setup = await load(shot)
  const loadMs = performance.now() - a
  const result = await page.evaluate(
    async ({ backend, warm, count }) => {
      const c = document.querySelector('#sky')
      const gl = backend === 'webgl2' ? c.getContext('webgl2') : null
      // finish() is not sufficient for all software command streams. Fence
      // and poll without sleeping the rendering thread until status changes.
      const channel = new MessageChannel()
      const yieldTask = () =>
        new Promise((resolve) => {
          channel.port1.onmessage = () => resolve()
          channel.port2.postMessage(1)
        })
      async function wait() {
        if (!gl) return window.flightQueue.onSubmittedWorkDone()
        const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        if (!f) throw Error('fence allocation failed')
        gl.flush()
        let status
        for (let i = 0; i < 1000000; i++) {
          await yieldTask()
          status = gl.clientWaitSync(f, 0, 0)
          if (status !== gl.TIMEOUT_EXPIRED) break
        }
        gl.deleteSync(f)
        if (status !== gl.CONDITION_SATISFIED && status !== gl.ALREADY_SIGNALED) throw Error('fence failed')
      }
      await wait()
      const frames = []
      let state,
        prev = 0
      for (let i = 0; i < warm + count; i++) {
        const mark = await new Promise((r) => requestAnimationFrame(r))
        const w = window.countWork(),
          begin = performance.now()
        const reply = await window.commandFlight({ type: 'advance', ticks: 2 })
        const issue = performance.now()
        await wait()
        const end = performance.now()
        state = reply.state
        if (reply.backend !== backend || state.tick !== (i + 1) * 2)
          throw Error('changed renderer or lost a simulation tick')
        frames.push({
          tick: state.tick,
          cpu: issue - begin,
          fence: end - issue,
          total: end - begin,
          raf: prev ? mark - prev : null,
          draws: w.calls,
          tri: w.triangles,
          uploads: w.uploads,
          bytes: w.bytes,
          submits: w.submits,
          passes: w.passes,
        })
        prev = mark
      }
      channel.port1.close()
      channel.port2.close()
      return { width: c.width, height: c.height, state, frames }
    },
    { backend, warm, count },
  )
  const stateHash = digest(result.state)
  const summary = {}
  for (const key of [
    'cpu',
    'fence',
    'total',
    'raf',
    'draws',
    'tri',
    'bytes',
    'uploads',
    'submits',
    'passes',
  ]) {
    const values = result.frames
      .slice(warm)
      .map((f) => f[key])
      .sort((a, b) => a - b)
    summary[key] = [0.5, 0.95, 0.99, 1].map((p) => +values[Math.ceil(values.length * p) - 1].toFixed(3))
  }
  const filename = path + '/' + [tag, backend, profile].join('-') + '.json'
  writeFileSync(
    filename,
    JSON.stringify(
      {
        tag,
        browser: browser.version(),
        adapter,
        commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
        utc: new Date().toISOString(),
        shot,
        setup,
        size,
        backend,
        profile,
        start,
        loadMs,
        warm,
        count,
        stateHash,
        summary,
        gpuTimes: null,
        presentationTimes: null,
        notes:
          'Nearest-rank p50/p95/p99/worst. RAF cadence is not actual scan-out. Timer unavailable. CPU includes command validation, two ticks, render and HUD. WebGPU queue completion or WebGL2 sync object. Software, never display FPS.',
        ...result,
      },
      null,
      2,
    ) + '\n',
  )
  console.log(filename, stateHash, summary)
  await close()
})
