import { isolated } from './isolate.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
await isolated('forest', async ({ launch, folder, browser }) => {
  const expected = new Map()
  for (const backend of ['webgl2', 'webgpu']) {
    const { info, page, end } = await launch(backend)
    assert.ok(info.count === info.idCount && info.count > 1000)
    const result = await page.evaluate(() => window.lab.execute())
    const hardware = await end()
    writeFileSync(
      folder + '/' + backend + '.json',
      JSON.stringify({ info, result, browser, hardware }, null, 2) + '\n',
    )
    assert.equal(result.cancellation, 'retired')
    assert.deepEqual(result.retired.failed, [])
    assert.equal(result.checks.length, 9)
    for (const row of result.checks) {
      if (!expected.has(row.id)) expected.set(row.id, row.visible)
      assert.equal(row.visible, expected.get(row.id))
      assert.equal(row.missing, 0, row.id)
    }
    assert.ok(result.checks.some((row) => row.lit > 0))
    assert.ok(result.checks.some((row) => row.lit === 0))
    assert.equal(result.rows.length, 27)
    console.log(
      backend,
      info.count,
      result.checks.map((x) => x.lit),
      result.retired,
    )
  }
})
