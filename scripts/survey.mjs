import { run, evidence, out } from './runner.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
await run(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 890, height: 565 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(50000)
  const errors = [],
    external = [],
    requests = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (!r.url().startsWith(origin)) external.push(new URL(r.url()).host)
  })
  await page.route('**/api/flight?op=data*', (r) => {
    requests.push(new URL(r.request().url()).searchParams.get('source'))
    return r.fulfill({ status: 429, headers: { 'Retry-After': '15' }, body: 'test fixture' })
  })
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  const ask = async (command) => {
    const r = await page.evaluate(
      (command) => window.astra.execute({ v: 1, seq: window.astra.describe().next, command }),
      command,
    )
    assert.ok(r.ok, JSON.stringify(r.error))
    return r.value
  }
  await ask({ type: 'clock', manual: true })
  const act = async (x) => {
    const scope = (await page.locator('dialog[open]').count()) ? 'dialog[open] ' : ''
    await page
      .locator(scope + '[data-action="' + x + '"]:visible')
      .first()
      .click()
  }
  const ids = await page.evaluate(() => Object.keys(window.astra.describe().experiments))
  const tested = []
  await act('shows')
  for (const id of ids) {
    await act('show:' + id)
    const observed = (await ask({ type: 'telemetry' })).experiments
    assert.deepEqual(
      observed.map((x) => x.id),
      [id],
    )
    if (!(await page.locator('dialog[open]').count())) await act('studio:' + id)
    await page.locator('#value_' + id).waitFor({ state: 'attached' })
    await act('flight')
    await act('toggle:' + id)
    assert.equal((await ask({ type: 'telemetry' })).experiments.length, 0)
    await act('toggle:' + id)
    assert.equal((await ask({ type: 'telemetry' })).experiments[0].id, id)
    await act('lab')
    await page.locator('#value_' + id).evaluate((e) => {
      e.value = '1.45'
      e.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const snapshot = await ask({ type: 'telemetry' })
    assert.equal(snapshot.experiments[0].value, 1.45)
    await act('studio:' + id)
    await act('continue')
    const frame = await ask({ type: 'advance', ticks: 36 })
    assert.ok(frame.state.tick > 0)
    await act('menu')
    await act('shows')
    tested.push({ id, showcase: true, inFlight: true, lab: 1.45 })
    console.log('Passed', id)
  }
  assert.equal(tested.length, 10)
  await act('show:atlas')
  await act('studio:atlas')
  await act('card')
  const [download] = await Promise.all([page.waitForEvent('download'), act('saveCard')])
  const card = JSON.parse(readFileSync(await download.path(), 'utf8'))
  assert.equal(card.generator, 'atlas-postcard-1')
  await act('playCard')
  const mixed = await ask({ type: 'advance', ticks: 400 })
  assert.equal(mixed.setup.world.seed, card.config.setup.world.seed)
  assert.deepEqual(
    mixed.experiments.map((x) => x.id),
    ['dream', 'director'],
  )
  await page.screenshot({ path: out + '/postcard.png' })
  await act('menu')
  await act('shows')
  await act('show:living')
  await act('studio:living')
  await act('sources')
  await page.selectOption('#sourceMode', 'live')
  await act('applyData')
  await page
    .locator('#content')
    .getByText(/HTTP 429/)
    .first()
    .waitFor()
  await act('close')
  const offline = await ask({ type: 'advance', ticks: 600 })
  assert.equal(offline.state.tick, 600)
  assert.ok(requests.includes('weather') && requests.includes('atlas') && requests.includes('quakes'))
  assert.deepEqual(external, [])
  assert.deepEqual(errors, [])
  evidence('showcases', {
    browser: browser.version(),
    backend: 'webgl2',
    tested,
    composed: mixed.experiments,
    postcardSeed: card.config.setup.world.seed,
    browser429Fallback: true,
    after429Ticks: offline.state.tick,
    errors,
    external,
  })
})
