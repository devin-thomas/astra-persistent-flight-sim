import { run, out } from './runner.mjs'
await run(async (browser, origin) => {
  const p = await browser.newPage({ viewport: { width: 1220, height: 710 } })
  p.on('console', (m) => console.log(m.type(), m.text().slice(0, 210)))
  p.on('pageerror', (e) => console.log('browser error', e.message))
  await p.goto(origin + '/?backend=webgl2')
  await p.waitForFunction(() => !!window.flightProbe)
  const snap = async (name) => {
    await p.evaluate(() => document.fonts.ready)
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
    await p.screenshot({ path: out + '/' + name + '.png' })
  }
  await snap('deck')
  await p.setViewportSize({ width: 390, height: 840 })
  await snap('mobile')
  await p.setViewportSize({ width: 1220, height: 710 })
  await p.getByRole('button', { name: 'Fly now' }).click()
  await snap('default')
})
