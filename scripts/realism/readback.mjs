// Render the human-facing cost tables from locked quiet runs, not from UI
// timings or the manual 60 fps image sequences. This does not execute a GPU.
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { revisions } from './revisions.mjs'
const get = (name) => JSON.parse(readFileSync('evidence/realism/fences/' + name + '-cost.json'))
const out = []
const add = (...items) => out.push(...items)
const table = (header) => {
  add('| ' + header.join(' | ') + ' |', '|' + header.map(() => '---').join('|') + '|')
  return (...x) => {
    assert.equal(x.length, header.length)
    add('| ' + x.join(' | ') + ' |')
  }
}
const med = (x) => x.toSorted((a, b) => a - b)[Math.floor(x.length / 2)]
const at = (list, side, metric, index = 0) => med(list.map((x) => x[side].samples[metric][index]))
const num = (n) => (+n).toFixed(1)
const pct = (x) => ((x - 1) * 100).toFixed(1) + '%'
const pass = (x) => (x ? 'Pass' : 'Miss')
const names = { release: 'AIR', recheck: 'Summit' }
const sides = ['before', 'candidate']
const formatTime = (seq) => seq.map(num).join(' / ')
const groups = ['recheck', 'release'].map(get)
const active = groups[0].rows
add(
  '# Frame costs on the cloud software renderer',
  '',
  '**' +
    active.filter((r) => r.pass).length +
    ' of ' +
    active.length +
    ' Summit cells meet the proposed cloud ceiling.** This is a budget result, not a benchmark of a discrete GPU, a phone or a browser running on either one. No absolute hardware frame rate is inferred.',
  '',
  'Two separate campaigns compare against the original game. The second candidate restores the distant skyline after a cheaper method left a white cutout. Each cell uses three interleaved pairs with a fresh session per visit, alternating the first side. All runs use one 760 × 480 CSS viewport at DPR 1, the same input tape, the same adapter, 60 warm draws and 240 measured draws. Each draw advances two flight ticks. Values in milliseconds. Width and height below are actual render dimensions, not CSS.',
  '',
  'The proposed limits are +25% for Economy and +35% for Balanced at **both** median and p95. The stricter +25% column holds both to the same cap. Ratios are the median of paired ratios, not the ratio of two medians. The range shows the least and largest p95 ratios across the three pairs. Three visits cannot establish statistical significance. A separate interface preflight overlapped part of the second campaign’s WebGPU Economy window. Its samples remain in the record. No capture or video encode was running with either campaign.',
  '',
)
for (const g of groups) {
  const { tag, rows } = g
  const pretty = names[tag]
  add(
    '## ' + pretty + ' against the original',
    '',
    '[' +
      tag +
      ' summary](fences/' +
      tag +
      '-cost.json) · [Raw frames and timer samples](fences/' +
      tag +
      '-raw.json.gz) · Browser ' +
      rows[0].samples[0].before.browser +
      ' · 720 measured intervals per side per cell.',
    '',
  )
  const report = table(['Route', 'Raster', 'Median Δ', 'p95 Δ', 'p95 spread', 'Proposed', '+25%'])
  for (const r of rows) {
    const [p50, p95] = r.medianRatios
    report(
      r.id,
      r.width + ' × ' + r.height,
      pct(p50),
      pct(p95),
      r.ranges[1].map(pct).join(' to '),
      pass(r.pass),
      pass(Math.max(p50, p95) <= 1.25),
    )
    for (const s of r.samples) {
      assert.equal(s.before.commit, revisions.control[1])
      assert.equal(s.candidate.commit, revisions[tag === 'recheck' ? 'summit' : 'heat'][1])
    }
  }
  add(
    '',
    '**Median visit at each percentile.** The browser interval starts when the frame begins and ends when the command fence completes. CPU is the submission-side interval. A separate requestAnimationFrame gap above 25 ms is counted against the 60 Hz threshold. It is not a measured display scanout. Worst shows the single highest wall interval across all three visits.',
    '',
  )
  const timing = table([
    'Route',
    'Build',
    'CPU p50 / p95',
    'Fenced p50 / p95 / p99',
    'Worst',
    'rAF p95',
    'Gaps >25 ms',
  ])
  for (const r of rows)
    for (const s of sides) {
      const q = r.samples
      timing(
        r.id,
        s === 'before' ? 'Original' : pretty,
        formatTime([0, 1].map((i) => at(q, s, 'cpu', i))),
        formatTime([0, 1, 2].map((i) => at(q, s, 'total', i))),
        num(Math.max(...q.map((t) => t[s].samples.total[3]))),
        num(at(q, s, 'raf', 1)),
        q.reduce((n, t) => n + t[s].over1_5x60, 0) + ' / 720',
      )
    }
  add(
    '',
    '**Work submitted at the median frame.** A GL draw is not a WebGPU command-buffer submission. Upload bytes here cover the instrumented update calls, not VRAM, cache traffic or every allocation.',
    '',
  )
  const work = table([
    'Route',
    'Build',
    'Draws',
    'Triangles',
    'Passes',
    'Update calls',
    'Update bytes',
    'WebGPU submissions',
  ])
  for (const r of rows)
    for (const s of sides)
      work(
        r.id,
        s === 'before' ? 'Original' : pretty,
        ...['draws', 'tri', 'passes', 'uploads', 'bytes'].map((k) => at(r.samples, s, k)),
        r.id.startsWith('webgpu') ? at(r.samples, s, 'submits') : 'n/a',
      )
  add(
    '',
    '**Separate API timers.** GL uses a disjoint timer query enclosing the two-tick draw. WebGPU reports pass-specific timestamps, in recorded order. These are software-adapter intervals, not physical GPU times. Do not sum the pass intervals or add them to the wall interval. Zero or missing timestamps are not evidence of a free pass.',
    '',
  )
  const timers = table(['Route', 'Build', 'Admitted / rejected', 'Query or pass p50 / p95'])
  for (const r of rows)
    for (const [i, q] of r.timers.entries())
      timers(
        r.id,
        i === 0 ? 'Original' : pretty,
        q.admitted === undefined ? 'unknown' : q.admitted + ' / ' + q.rejected,
        q.msByPass?.map((x) => '#' + x.index + ': ' + formatTime([x.median, x.p95])).join('; ') ||
          q.reason ||
          'unknown',
      )
  add('')
}
add(
  '## Where the extra time went',
  '',
  '[Five-stage pilot and isolation results](fences/chain-cost.json) · [Raw pilot](fences/chain-raw.json.gz) · [Rejected first readback](fences/rejected-first-ablation.json.gz)',
  '',
  'One shorter WebGL2 flight per stage, 14 warm and 48 measured frames. The first artwork costs far more than the original. The later revisions reduce that cost without changing simulation, camera, frame dimensions or sample settings. The last stage was appended separately. Compare the direction of change, not small differences between adjacent variants.',
  '',
)
const pilot = get('chain')
const journey = table(['Profile', 'Original', 'Ice', 'AIR', 'Rejected sky', 'Summit'])
for (const r of pilot.rows)
  journey(r.quality, ...r.entries.map((x) => formatTime(x.summary.total.slice(0, 2))))
add(
  '',
  '**Summit stationary control.** Nine measured draws per row. Freeze reuses the exact shadow map of that pose, while shadow also removes the receivers. Surfaces substitutes a basic material for land and water. Atmosphere removes aerial fog. Bulksky substitutes a flat dome. Full-repeat checks the noise floor. Different substitutions interact. A difference inside the full-repeat spread is not a measured saving.',
  '',
)
const split = table(['Profile', 'Change', 'p50 / p95', 'Draws', 'Triangles'])
for (const r of pilot.rows)
  for (const x of r.entries.at(-1).splits)
    split(r.quality, x.mode, formatTime(x.total.slice(0, 2)), x.calls[0] ?? x.calls, x.tri[0] ?? x.tri)
add(
  '',
  'Only the whole-flight comparison decides the guardrail. Removing the depth draw alone does not recover the overrun. Flattening the land and sea tests a cost hypothesis, not an acceptable release fallback. Keep the original as the passing historical control and this branch as an unmerged review candidate until a cheaper path passes the same checks.',
  '',
)
const report = out.join('\n')
const path = 'evidence/realism/FENCES.md'
if (process.argv.includes('--check')) assert.equal(readFileSync(path, 'utf8'), report)
else writeFileSync(path, report)
console.log(report.split('\n')[2])
