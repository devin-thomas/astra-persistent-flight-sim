import { isolated } from './isolate.mjs'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
await isolated('contact', async ({ launch, folder, browser }) => {
  const { page, info, end } = await launch('offline')
  const result = await page.evaluate(() => window.lab.execute())
  const hw = await end()
  const { recorded, samples, hz, at, channels, states } = result
  const [muted, tyre, external, cabin, hidden] = channels
  assert.equal(recorded.tick, 4651)
  assert.equal(samples.find((r) => r.stroke > 0).tick, recorded.tick + 1)
  // The envelope starts at zero. Compare integer sample indices, not
  // the rounded difference between two floating-point seconds.
  const start = Math.round(at * tyre.rate)
  console.log('Scheduled', start, 'first over the floor', tyre.first)
  assert.equal(tyre.first, start + 1)
  assert.equal(muted.peak, 0)
  assert.equal(hidden.ending, 0)
  assert.ok(channels.every((c) => c.peak < 0.3))
  assert.ok(cabin.peak < external.peak && cabin.stereoDifference < external.stereoDifference)
  assert.ok(external.shapes.every((r) => r.a >= 0 && r.a <= 0.038))
  for (const state of states) {
    assert.equal(state.marks[4].events, 0)
    assert.equal(state.marks.at(-1).events, state.name === 'disconnect' ? 0 : 1)
  }
  const report = {
    note: 'One deterministic touchdown. A visual spring begins on the next simulation step; the synth event starts on the touchdown sample. Lifecycle edges are synthetic inputs to the prototype. No live sound, device haptics, subjective mix or user gesture asserted.',
    browser,
    info,
    hw,
    ...result,
  }
  writeFileSync(folder + '/offline.json', JSON.stringify(report) + '\n')
  console.log(
    recorded.tick,
    tyre.first / tyre.rate,
    channels.map((c) => [c.mode, c.peak]),
    states.map((s) => s.name),
  )
})
