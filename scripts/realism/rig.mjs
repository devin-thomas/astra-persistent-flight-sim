import { build } from 'vite'
import { run, out } from '../runner.mjs'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { monitor } from './harness.mjs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const dir = out + '/realism/rig'
mkdirSync(dir, { recursive: true })
await build({
  configFile: false,
  publicDir: false,
  build: {
    lib: { entry: 'scripts/realism/rig-entry.mjs', formats: ['es'], fileName: () => 'rig.js' },
    outDir: dir + '/bundle',
    emptyOutDir: true,
    chunkSizeWarningLimit: 3000,
  },
})
await run(async (browser, origin) => {
  for (const backend of process.argv.includes('--one') ? ['webgl2'] : ['webgl2', 'webgpu']) {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
    page.setDefaultTimeout(90000)
    const errors = []
    await page.addInitScript(monitor)
    page.on('console', (m) => {
      if (m.type() !== 'debug') console.log(m.text().slice(0, 900))
      if (m.type() === 'error') errors.push(m.text().slice(0, 500))
    })
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url())
      if (u.origin !== origin) return r.abort()
      if (u.pathname === '/lab')
        return r.fulfill({
          contentType: 'text/html',
          body: '<body style="margin:0"><script type="module" src="/rig.js"></script>',
        })
      if (u.pathname === '/rig.js')
        return r.fulfill({ contentType: 'text/javascript', body: readFileSync(dir + '/bundle/rig.js') })
      return r.abort()
    })
    await page.goto(origin + '/lab')
    const info = await page.evaluate((id) => window.startRig(id), backend)
    assert.equal(info.backend, backend)
    const frames = []
    for (const options of [
      { curve: 'raw' },
      { curve: 'neutral' },
      { curve: 'agx' },
      { curve: 'aces' },
      ...[12, 55].flatMap((elevation) =>
        [26, 206].flatMap((azimuth) => [0, 0.84].map((storm) => ({ elevation, azimuth, storm }))),
      ),
      { yaw: 0.5 },
      { yaw: -0.66 },
      { y: 850 },
    ]) {
      const { png, ...facts } = await page.evaluate((o) => window.lab.turn(o), options)
      const buffer = Buffer.from(png, 'base64')
      const im = PNG.sync.read(buffer),
        data = im.data
      const ramp = facts.samples.map(({ x, y }) => data[4 * (y * im.width + x)])
      let pole = 0
      const clipped = [0, 0, 0, 0, 0, 0]
      for (let y = 0; y < im.height; y++) {
        const i = 4 * (y * im.width + im.width / 2)
        if (data[i] > 190 && data[i + 1] < 40 && data[i + 2] > 120) pole++
        if (y >= 212 && y < 322)
          for (const [j, x] of [-3.63, -2.41, -1.19, 1.18, 2.42, 3.62].entries()) {
            for (let dx = -24; dx < 24; dx++) {
              const k = 4 * (y * im.width + im.width / 2 + Math.round(x * facts.expected) + dx)
              if (Math.max(data[k], data[k + 1], data[k + 2]) === 255) clipped[j]++
            }
          }
      }
      writeFileSync(dir + '/' + backend + '-' + frames.length + '.png', buffer)
      console.log(options, ramp.join('/'), pole, facts.expected, facts.angle, clipped)
      frames.push({ options, ...facts, ramp, pole, clipped })
      if (options.curve === 'raw') {
        assert.ok(Math.abs(pole - facts.expected) <= 1)
        assert.ok(ramp.every((v, i) => Math.abs(v - facts.samples[i].n) <= 2))
      }
      assert.ok(facts.angle < 0.5)
      assert.deepEqual(facts.losses, [])
    }
    const stress = process.argv.includes('--stress')
      ? await page.evaluate(() => window.lab.measure(40))
      : null
    if (stress) {
      for (let i = 4; i < stress.rows.length; i++) {
        const a = stress.rows[i],
          b = stress.rows[i - 4]
        for (const key of ['resident', 'materials', 'meshes', 'textures', 'geometries'])
          assert.equal(a[key], b[key], key + ' growth in ' + a.profile)
      }
      assert.deepEqual(stress.losses, [])
    }
    const adapter = await page.evaluate(() => window.workDetails())
    writeFileSync(
      dir + '/' + backend + '.json',
      JSON.stringify({ info, adapter, frames, stress, browser: browser.version() }, null, 2) + '\n',
    )
    await page.evaluate(() => window.lab.dispose())
    await page.close()
    assert.deepEqual(errors, [])
  }
})
