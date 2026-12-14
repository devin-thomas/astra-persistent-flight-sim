import { isolated } from './isolate.mjs'
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { digest } from './harness.mjs'
import assert from 'node:assert/strict'
const arg = (key, v) => process.argv.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? v
const selected = new RegExp(arg('only', '.'))
const jobs = []
for (const id of ['prop', 'glider', 'jet', 'halo']) {
  for (const [azimuth, elevation, angle, pitch] of [
    [26, 22, -0.64, 0.34],
    [206, 12, 2.11, -0.28],
  ])
    for (const mode of ['key', 'probe', 'outline', 'normals', 'roughness']) {
      jobs.push({
        kind: 'craft',
        name: id + '-' + azimuth + '-' + mode,
        input: { id, azimuth, elevation, angle, pitch, mode },
      })
    }
  for (const accent of ['#0e78a7', '#aae21a', '#742a77']) {
    jobs.push({
      kind: 'craft',
      name: id + '-' + accent.slice(1),
      input: { id, accent, azimuth: 26, elevation: 22, angle: -0.64, pitch: 0.34, mode: 'key' },
    })
  }
}
for (const key of ['KSAT', 'NZQN', 'coordinates'])
  for (const agl of [165, 1060]) {
    jobs.push({ kind: 'place', name: key + '-' + agl, input: { key, agl, angle: agl < 300 ? 0.37 : 0.59 } })
  }
for (const relief of [0.3, 2.4])
  for (const angle of [1.26, 0.26]) {
    jobs.push({
      kind: 'place',
      name: 'relief-' + relief + '-' + angle,
      input: { key: 'sound', agl: 1300, angle, relief },
    })
  }
for (const seed of [1773, 2911])
  for (const agl of [91, 92, 93])
    jobs.push({
      kind: 'place',
      name: 'shore-' + seed + '-' + agl,
      input: { key: 'sound', agl, seed, angle: 0.175, frame: 0 },
    })
function light(png) {
  const { width, height, data } = PNG.sync.read(png)
  let clip = 0,
    border = 0,
    colours = 0
  for (let i = 0; i < data.length; i += 4) {
    const max = Math.max(data[i], data[i + 1], data[i + 2])
    if (max > 20) colours++
    if (max < 255) continue
    clip++
    const x = (i / 4) % width,
      y = Math.floor(i / 4 / width)
    if (x < 2 || y < 2 || x >= width - 2 || y >= height - 2) border++
  }
  return { width, height, colours, clip, border }
}
await isolated(
  'atelier',
  async ({ launch, folder, browser }) => {
    for (const backend of arg('backend', 'webgl2,webgpu').split(',')) {
      const { page, end, info } = await launch(backend, { profile: 'balanced' })
      const rows = []
      for (const { kind, name, input } of jobs.filter((x) => selected.test(x.name))) {
        const { png, state, failures, ...facts } = await page.evaluate(
          ({ kind, input }) => window.lab[kind](input),
          { kind, input },
        )
        const image = Buffer.from(png, 'base64'),
          stats = light(image),
          sha = digest(image)
        assert.deepEqual(failures, [])
        if (kind === 'craft' && input.mode === 'key')
          assert.equal(stats.border, 0, name + ' clips at the border')
        if (kind === 'craft' && input.mode === 'probe') assert.ok(stats.colours > 50, 'no indirect read')
        if (kind === 'place') assert.equal(state.tick, input.frame ?? 240)
        writeFileSync(folder + '/' + backend + '-' + name + '.png', image)
        rows.push({
          name,
          input,
          ...facts,
          sha,
          ...stats,
          ...(state ? { state: digest(state), tick: state.tick } : {}),
        })
        console.log(backend, name, sha.slice(0, 8), stats.clip, stats.border)
      }
      if (!process.argv.some((a) => a.startsWith('--only')))
        for (const id of ['prop', 'glider', 'jet', 'halo']) {
          const colours = rows.filter(
            (x) => x.input.id === id && x.input.mode === 'key' && x.input.azimuth === 26,
          )
          assert.equal(new Set(colours.map((x) => x.sha)).size, 4, id + ' accent not visible')
        }
      const hardware = await end()
      writeFileSync(
        folder + '/' + backend + '.json',
        JSON.stringify({ browser, info, hardware, rows }, null, 2) + '\n',
      )
    }
  },
  784,
  442,
)
