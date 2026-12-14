import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
await isolated('recovery', async ({ launch, folder, browser }) => {
  const param = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
  for (const backend of param('backend', 'webgl2,webgpu').split(',')) {
    const dpr = +param('dpr', 1)
    const { page, info, end } = await launch(backend, {}, { width: 390, height: 844 }, null, {
      deviceScaleFactor: dpr,
      isMobile: true,
      hasTouch: true,
    })
    const path = folder + '/' + backend + '-' + dpr
    const budget = await page.evaluate(() => window.lab.thresholds())
    assert.deepEqual(
      budget.events.map((x) => x.changed),
      [0, 1, 0, 0, 1],
    )
    assert.equal(budget.held, 'enhanced')
    const result = await page.evaluate(() => window.lab.cycles())
    const { screenshot, ...field } = result
    writeFileSync(path + '-ripple.png', Buffer.from(screenshot, 'base64'))
    assert.ok(field.released)
    assert.equal(field.rows.length, 16)
    assert.ok(field.fallback.lost && field.fallback.disposed && field.fallback.updated > field.fallback.frame)
    assert.match(field.fallback.canvas, /CPU/)
    for (const row of field.rows)
      assert.ok(row.draws.every((r, i) => r.frame === 3 * (i + 1) && r.error === 0 && r.count === 4))
    // A mobile context without a viewport tag silently lays out at
    // 980 CSS pixels. Verify the requested and actual dimensions.
    assert.deepEqual(info.css, [390, 844])
    const sizes = [info]
    for (const [width, height, custom] of [
      [844, 390, true],
      [760, 480, false],
      [1280, 720, false],
      [390, 844, false],
    ]) {
      await page.setViewportSize({ width, height })
      const resized = await page.evaluate((custom) => window.lab.rotate(custom), custom)
      assert.deepEqual(resized.css, [width, height])
      sizes.push(resized)
    }
    for (const sample of sizes) {
      assert.equal(sample.count, 1)
      for (let i = 0; i < 2; i++)
        assert.ok(Math.abs(sample.canvas[i] - sample.css[i] * sample.scale * Math.min(2, dpr)) <= 1)
    }
    const crash = await page.evaluate(() => window.lab.breakDevice())
    await page.waitForFunction(
      () => {
        const s = window.lab.describe()
        return s.failed || (!s.restoring && s.generation > 1)
      },
      undefined,
      { timeout: 120000 },
    )
    const { frame, ...recovery } = await page.evaluate(() => window.lab.finish())
    assert.equal(recovery.old.tick, crash.requested.tick)
    assert.equal(recovery.next.tick, recovery.old.tick + 1)
    assert.equal(recovery.old.backend, 'webgl2')
    assert.equal(recovery.old.model, 'economy')
    assert.equal(recovery.old.pixels, 0.82)
    assert.equal(recovery.old.count, 1)
    writeFileSync(path + '-restored.png', Buffer.from(frame, 'base64'))
    writeFileSync(
      path + '.json',
      JSON.stringify(
        { browser, info, field, budget, sizes, crash, recovery, hardware: await end() },
        null,
        2,
      ) + '\n',
    )
    console.log(backend, field.fallback.canvas, field.rows.length, recovery.next)
  }
})
