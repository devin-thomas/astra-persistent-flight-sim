// Bundle only this diagnostic entry into an ephemeral, routed, same-origin
// test page. Nothing under dist/ or an API route can activate the hooks.
import { build } from 'vite'
import { mkdirSync, readFileSync } from 'node:fs'
import { run, out } from '../runner.mjs'
import { monitor } from './harness.mjs'
import assert from 'node:assert/strict'
export async function isolated(name, task, width = 704, height = 396, fixtures = {}) {
  const folder = out + '/realism/' + name
  mkdirSync(folder, { recursive: true })
  const bundle = folder + '/lab'
  await build({
    configFile: false,
    publicDir: false,
    build: {
      lib: { entry: 'scripts/realism/' + name + '-entry.mjs', formats: ['es'], fileName: () => name + '.js' },
      outDir: bundle,
      emptyOutDir: true,
      chunkSizeWarningLimit: 3000,
    },
  })
  return run(async (browser, origin) => {
    const launch = async (backend, options = {}, size = { width, height }, extra, optionsPage = {}) => {
      const page = await browser.newPage({ ...optionsPage, viewport: size, reducedMotion: 'reduce' })
      const errors = [],
        external = []
      await page.addInitScript(monitor)
      if (extra) await page.addInitScript(extra)
      page.setDefaultTimeout(120000)
      page.on('pageerror', (e) => {
        errors.push(e.message)
        console.error(e.message.slice(0, 500))
      })
      page.on('console', (entry) => {
        if (entry.type() === 'error') {
          console.error(entry.text().slice(0, 560))
          errors.push(entry.text().slice(0, 120))
        }
      })
      await page.route('**/*', (r) => {
        const u = new URL(r.request().url())
        if (u.origin !== origin) {
          external.push(u.protocol)
          return r.abort()
        }
        if (u.pathname.startsWith('/fixtures/') && Object.hasOwn(fixtures, u.pathname))
          return r.fulfill({
            contentType: u.pathname.endsWith('.png') ? 'image/png' : 'image/ktx2',
            body: fixtures[u.pathname],
          })
        if (u.pathname === '/lab')
          return r.fulfill({
            contentType: 'text/html',
            body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><script type="module" src="/lab.js"></script>',
          })
        if (u.pathname === '/lab.js')
          return r.fulfill({
            contentType: 'text/javascript',
            body: readFileSync(bundle + '/' + name + '.js'),
          })
        return r.abort()
      })
      await page.goto(origin + '/lab')
      const info = await page.evaluate(
        ([backend, options]) => window.launch(backend, options),
        [backend, options],
      )
      assert.equal(info.backend, backend)
      return {
        page,
        info,
        errors,
        async end() {
          const hardware =
            backend === 'offline'
              ? { adapter: null, samples: null }
              : await page.evaluate(() => ({
                  adapter: window.workDetails(),
                  samples: window.msaa,
                }))
          await page.evaluate(() => window.lab.dispose())
          await page.close()
          assert.deepEqual(external, [])
          assert.deepEqual(errors, [])
          return hardware
        },
      }
    }
    return task({ folder, launch, browser: browser.version() })
  })
}
