import { isolated } from './isolate.mjs'
import { digest } from './harness.mjs'
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const pairs = []
await isolated(
  'spancheck',
  async ({ launch, folder, browser }) => {
    for (const backend of ['webgl2', 'webgpu']) {
      const lab = await launch(backend)
      for (const [world, profile] of [
        ['sound', 'economy'],
        ['sound', 'balanced'],
        ['dream', 'balanced'],
        ['earth', 'balanced'],
        ['dream', 'enhanced'],
        ['earth', 'extreme'],
      ]) {
        const layout = await lab.page.evaluate(([w, q]) => window.lab.build(w, q), [world, profile])
        const poses = [
          [-481, 0.3, 0.2],
          [-479, -2.1, 0.32],
          [479, 0.69, 0.19],
          [481, -0.6, 0.45],
          [1890, 0.08, 1.13],
        ]
        for (const [i, pose] of poses.entries()) {
          const sample = async (whole) => {
            const { image, errors, ...work } = await lab.page.evaluate(
              ([p, b]) => window.lab.sample(...p, b),
              [pose, whole],
            )
            const frame = PNG.sync.read(Buffer.from(image, 'base64'))
            assert.deepEqual(errors, [])
            assert.equal(frame.width, layout.width)
            assert.equal(frame.height, layout.height)
            assert.ok(new Set(frame.data).size > 100)
            return { ...work, pixels: digest(frame.data) }
          }
          if (i === 0) await sample(true)
          const a = await sample(i % 2 === 0),
            b = await sample(i % 2 !== 0)
          const [full, trimmed] = i % 2 === 0 ? [a, b] : [b, a]
          assert.equal(full.pixels, trimmed.pixels, backend + ' ' + world + ' ' + profile + ' ' + i)
          assert.ok(trimmed.triangles <= full.triangles && trimmed.calls <= full.calls)
          assert.equal(trimmed.passes, full.passes)
          pairs.push({ backend, world, profile, pose, layout, full, trimmed })
          writeFileSync(folder + '/pairs.json', JSON.stringify({ browser, pairs }) + '\n')
          console.log(
            backend,
            world,
            profile,
            pose[0],
            full.triangles - trimmed.triangles,
            'triangles spared',
          )
        }
      }
      await lab.end()
    }
    assert.equal(pairs.length, 60)
  },
  760,
  480,
)
