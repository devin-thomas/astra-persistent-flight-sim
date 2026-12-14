import { run, out } from '../runner.mjs'
import { open, digest, match } from './harness.mjs'
import { viewport, version, shots, inspections } from './shots.mjs'
import { PNG } from 'pngjs'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const arg = (name, otherwise) =>
  process.argv.find((x) => x.startsWith('--' + name + '='))?.split('=')[1] ?? otherwise
const tag = arg('tag', 'candidate'),
  profile = arg('profile', 'balanced'),
  filter = new RegExp(arg('only', '.*')),
  withHUD = !process.argv.includes('--clean-only')
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const commit = git('rev-parse', 'HEAD')
const source = digest(
  git(
    'ls-files',
    '-z',
    '--cached',
    '--others',
    '--exclude-standard',
    'src',
    'public',
    'index.html',
    'package-lock.json',
    'vite.config.ts',
  )
    .split('\0')
    .filter(Boolean)
    .map((k) => [k, digest(readFileSync(k))]),
)
const folder = out + '/realism/' + tag
mkdirSync(folder, { recursive: true })
const n = Number(arg('rounds', '2'))
await run(async (browser, origin) => {
  for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
    const file = folder + '/' + backend + '.json'
    const other = arg('pair', '')
    const reference = other
      ? JSON.parse(readFileSync(out + '/realism/' + other + '/' + backend + '.json')).frames
      : null
    const report = {
      commit,
      source,
      dirty: !!git('status', '--porcelain'),
      version,
      browser: browser.version(),
      recorded: new Date().toISOString(),
      profile,
      backend,
      viewport,
      contexts: 0,
      frames: [],
    }
    const cases = (process.argv.includes('--inspections') ? inspections : shots).filter((s) =>
      filter.test(s.id),
    )
    // Restart at a completed browser-context boundary, never in the middle of
    // an unverified route. Keep the image only after rechecking its identity.
    if (process.argv.includes('--resume') && existsSync(file)) {
      const prior = JSON.parse(readFileSync(file, 'utf8'))
      for (const key of ['commit', 'source', 'version', 'browser', 'profile', 'backend', 'viewport'])
        assert.deepEqual(prior[key], report[key], key + ' does not match this capture')
      if (prior.contexts > 0) {
        const ids = cases.flatMap((s) => (s.ticks ?? [0]).map((x) => s.id + '-' + x))
        assert.deepEqual(
          prior.frames.map((f) => f.id),
          ids,
        )
        for (const f of prior.frames) {
          const filename = folder + '/' + backend + '-' + f.id
          assert.equal(digest(readFileSync(filename + '.png')), f.sha256)
          assert.ok(existsSync(filename + '-crop.png'))
          if (withHUD) assert.ok(existsSync(filename + '-hud.png'))
          if (reference)
            match(
              reference.find((r) => r.id === f.id),
              f,
            )
        }
        Object.assign(report, prior)
        console.log('checked prior context', backend, report.contexts, 'of', n)
      }
    }
    for (let i = report.contexts; i < n; i++) {
      const { page, adapter, load, close, call, info } = await open(
        browser,
        origin,
        backend,
        viewport,
        profile,
      )
      if (report.adapter) assert.deepEqual(report.adapter, adapter)
      report.adapter = adapter
      for (const shot of cases) {
        const setup = await load(shot)
        let at = 0
        for (const tick of shot.ticks ?? [0]) {
          if (shot.hop)
            for (const [boundary, index] of [
              [2220, 5],
              [4680, 7],
            ])
              if (at <= boundary && tick > boundary) {
                if (boundary > at) await call({ type: 'advance', ticks: boundary - at })
                at = boundary
                await call(info.examples.hop[index])
              }
          const id = shot.id + '-' + tick
          const data = await page.evaluate(
            async ({ ticks, record }) => {
              const command = ticks ? { type: 'advance', ticks } : { type: 'pause', value: false }
              const { a, w: raw } = await window.measureDraw(command)
              const w = { ...raw }
              const c = document.querySelector('#sky')
              const image = record
                ? (await window.commandFlight({ type: 'capture' })).image.split(',')[1]
                : null
              return { a, w, width: c.width, height: c.height, image }
            },
            { ticks: tick - at, record: i === 0 },
          )
          at = tick
          const { a, w, width, height, image } = data
          assert.equal(a.state.tick, tick)
          assert.equal(a.backend, backend)
          assert.equal(a.mode, 'recorded')
          const input = { setup, shot, examples: shot.hop ? info.examples.hop : [], effects: a.experiments }
          const stateHash = digest({ state: a.state, result: a.result, target: a.target })
          const row = {
            id,
            version,
            tick,
            width,
            height,
            profile,
            backend,
            inputHash: digest(input),
            stateHash,
            camera: a.camera,
            mode: a.mode,
          }
          if (i === 0) {
            const png = Buffer.from(image, 'base64')
            assert.equal(png.readUInt32BE(16), width)
            assert.equal(png.readUInt32BE(20), height)
            assert.ok(png.length > 12000, 'empty ' + id)
            if (reference)
              match(
                reference.find((r) => r.id === id),
                row,
              )
            const filename = folder + '/' + backend + '-' + id
            writeFileSync(filename + '.png', png)
            if (withHUD) await page.screenshot({ path: filename + '-hud.png' })
            const [x, y, cw, ch] = (width === 1280 ? shot.crop : null) ?? [
              Math.floor(width / 4),
              Math.floor(height / 4),
              Math.floor(width / 2),
              Math.floor(height / 2),
            ]
            const crop = new PNG({ width: cw, height: ch })
            PNG.bitblt(PNG.sync.read(png), crop, x, y, cw, ch, 0, 0)
            writeFileSync(filename + '-crop.png', PNG.sync.write(crop))
            report.frames.push({ ...row, sha256: digest(png), work: w, input, crop: [x, y, cw, ch] })
            console.log(backend, id, width, height, w.calls, w.triangles, stateHash.slice(0, 10))
          } else
            match(
              report.frames.find((r) => r.id === id),
              row,
            )
        }
        writeFileSync(file, JSON.stringify(report, null, 2) + '\n')
      }
      await close()
      report.contexts++
      assert.ok(report.frames.length)
      for (const key of ['inputHash', 'tick', 'backend', 'width', 'stateHash'])
        assert.throws(() => match(report.frames[0], { ...report.frames[0], [key]: 'drift' }))
      writeFileSync(file, JSON.stringify(report, null, 2) + '\n')
      console.log('complete', backend, report.contexts, 'of', n, report.frames.length)
    }
  }
})
