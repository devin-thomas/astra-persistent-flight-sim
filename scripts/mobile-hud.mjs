import assert from 'node:assert/strict'
import { evidence, out, run } from './runner.mjs'

const devices = [
  { name: 'narrow', width: 320, height: 568 },
  { name: 'portrait', width: 402, height: 722 },
  { name: 'landscape', width: 874, height: 292, inset: 54 },
]
const within = (r, w, h) => r.x >= 0 && r.y >= 0 && r.x + r.width <= w + 1 && r.y + r.height <= h + 1
const overlaps = (a, b) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y

const command = (page, c) =>
  page.evaluate(async (command) => {
    const r = await window.astra.execute({ v: 1, seq: window.astra.describe().next, command })
    if (!r.ok) throw new Error(r.error.detail)
    return r.value
  }, c)
const step = (page) => command(page, { type: 'advance', ticks: 5 })

await run(async (browser, origin) => {
  const records = []
  for (const { name, width, height, inset } of devices) {
    console.log(name + ': opening simulated phone')
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (r) => (new URL(r.request().url()).origin === origin ? r.continue() : r.abort()))
    await page.goto(origin + '/?backend=webgl2&safe=1')
    await page.waitForFunction(() => !!window.flightProbe)
    await command(page, { type: 'clock', manual: true })
    if (inset) {
      // Chromium headless cannot supply Safari notch insets: model the reserved margins explicitly.
      await page.addStyleTag({
        content: `body.touch-on { --flight-edge-start: ${inset}px; --flight-edge-end: ${inset}px; }`,
      })
    }
    await page.selectOption('#world', 'dream')
    await page.selectOption('#aircraft', 'halo')
    await page.selectOption('#activity', 'race')
    const tap = (s) => page.locator(s).tap()
    await tap('[data-action="launch"]')
    await tap('#hud [data-action="menu"]')
    await tap('#panel [data-action="flight"]')
    await tap('#panel [data-action="toggle:dream"]')
    await page.getByRole('heading', { name: 'Experiments in flight' }).waitFor()
    await tap('#panel [data-action="close"]')
    await step(page)

    const bounds = {}
    for (const selector of [
      '#hud [data-action="menu"]',
      '#hud [data-action="pause"]',
      '#hud .flight-touch-tools [data-action="camera"]',
      '#hud .flight-touch-tools [data-action="map"]',
      '#objective',
      '#stick',
      '#brake',
      '#throttle',
      '#instrument',
    ]) {
      const node = page.locator(selector)
      assert.equal(await node.isVisible(), true, selector)
      const box = await node.boundingBox()
      assert.ok(within(box, width, height), JSON.stringify({ name, selector, box }))
      if (selector !== '#objective' && selector !== '#instrument') {
        assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify({ name, selector, box }))
        assert.equal(
          await node.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }),
          true,
          selector + ' intercepted',
        )
      }
      bounds[selector] = box
    }
    const lower = ['#stick', '#brake', '#throttle', '#instrument']
    for (const [i, a] of lower.entries())
      for (const b of lower.slice(i + 1))
        assert.equal(overlaps(bounds[a], bounds[b]), false, JSON.stringify({ name, a, b, bounds }))
    assert.equal(await page.locator('#hud .flight-tools').isVisible(), false)
    assert.equal(await page.locator('main > #instruments').isVisible(), false)
    assert.equal(await page.locator('#instruments [data-action="studio:dream"]').count(), 1)
    await page.screenshot({ path: out + '/mobile-hud-' + name + '.jpg', type: 'jpeg', quality: 82 })

    console.log(name + ': layout and hit targets passed')
    await tap('#hud [data-action="pause"]')
    await step(page)
    await page.getByText('Flight paused', { exact: true }).waitFor()
    await tap('#alert [data-action="pause"]')
    await step(page)
    await tap('#hud .flight-touch-tools [data-action="camera"]')
    await page.locator('#notice').filter({ hasText: 'Cockpit' }).waitFor()
    await tap('#hud .flight-touch-tools [data-action="map"]')
    await page.getByRole('heading', { name: 'Flight map' }).waitFor()
    await tap('#panel [data-action="close"]')
    await tap('#hud [data-action="menu"]')
    await tap('#panel [data-action="readouts"]')
    await page.getByRole('heading', { name: 'Active readouts' }).waitFor()
    assert.equal(await page.locator('#panel #instruments [data-action="studio:dream"]').isVisible(), true)
    await tap('#panel [data-action="close"]')
    assert.equal(await page.locator('main > #instruments').isVisible(), false)

    console.log(name + ': pause, camera, map and readouts passed')
    // Real steering/throttle input intentionally switches out of the scripted clock.
    // Re-arm it only to sample the input that the browser actually delivered.
    const sample = async () => {
      await command(page, { type: 'clock', manual: true })
      await step(page)
    }
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    const point = (id, x, y) => ({ id, x, y })
    const b = bounds['#stick']
    const left = point(0, b.x + b.width / 2, b.y + b.height / 2)
    const drift = point(0, left.x + b.width * 0.29, left.y + b.height * 0.05)
    const brake = bounds['#brake']
    const right = point(1, brake.x + brake.width / 2, brake.y + brake.height / 2)
    await touch('touchStart', [left])
    await touch('touchMove', [drift])
    await page.waitForFunction(() =>
      document.querySelector('#stick span').style.transform.includes('translate'),
    )
    await touch('touchStart', [drift, right])
    await sample()
    await page.waitForFunction(() => document.querySelector('#status').textContent === 'Brake', null, {
      timeout: 8000,
    })
    await touch('touchEnd', [])
    await sample()
    await page.waitForFunction(() => !document.querySelector('#stick span').style.transform)
    await page.waitForFunction(() => document.querySelector('#status').textContent !== 'Brake')
    const slider = bounds['#throttle']
    const high = point(0, slider.x + slider.width / 2, slider.y + slider.height * 0.11)
    await touch('touchStart', [high])
    await touch('touchEnd', [])
    await sample()
    await page.waitForFunction(() => Number(document.querySelector('#power').textContent) > 70, null, {
      timeout: 8000,
    })
    console.log(name + ': live two-thumb controls passed')
    assert.deepEqual(errors, [])
    records.push({
      name,
      width,
      height,
      inset: inset ?? null,
      bounds,
      dualTouch: true,
      readouts: true,
      errors,
    })
    await page.close()
  }
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' })
  await desktop.goto(origin + '/?backend=webgl2&safe=1')
  await desktop.waitForFunction(() => !!window.flightProbe)
  await command(desktop, { type: 'clock', manual: true })
  await desktop.locator('[data-action="launch"]').click()
  assert.equal(await desktop.locator('#hud .flight-tools').isVisible(), true)
  assert.equal(await desktop.locator('#hud .flight-touch-tools').isVisible(), false)
  assert.equal(await desktop.locator('#stick').isVisible(), false)
  await desktop.keyboard.press('p')
  await step(desktop)
  await desktop.getByText('Flight paused', { exact: true }).waitFor()
  await desktop.close()
  evidence('mobile-hud', { browser: browser.version(), records, desktop: '1280×720 toolbar and pause' })
})
