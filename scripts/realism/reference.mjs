// Recompute the two blinded shots against their respective golden files.
// An approval mismatch fails. No write path or alternate tolerance exists.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { reference } from '../reference.mjs'
import { revisions } from './revisions.mjs'

const folder = 'evidence/realism/reference/'
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const approval = JSON.parse(readFileSync(folder + 'approval.json'))
assert.equal(approval.backend, 'webgl2')
assert.equal(approval.profile, 'balanced')
assert.equal(approval.tick, 120)
assert.equal(approval.toleranceExclusive, 12)
assert.deepEqual(approval.size, [760, 480])
assert.deepEqual(approval.grid, [20, 12])
const old = readFileSync('test/visual-reference.json')
const revised = readFileSync('test/visual-reference-summit.json')
assert.equal(hash(old), approval.originalGolden)
assert.equal(hash(revised), approval.candidateGolden)
assert.deepEqual(
  approval.rows.map((s) => [s.id, s.anonymous]),
  [
    ['summit', 'A'],
    ['before', 'B'],
  ],
)
for (const q of approval.rows) {
  const original = q.id === 'before'
  assert.equal(q.source, revisions[original ? 'control' : 'summit'][0])
  const b = readFileSync(folder + q.id + '.png'),
    pic = PNG.sync.read(b)
  assert.equal(hash(b), q.sha256)
  assert.deepEqual([pic.width, pic.height], approval.size)
  const actual = reference(b)
  assert.deepEqual(actual, JSON.parse(original ? old : revised))
  const baseline = JSON.parse(old)
  const mean = actual.reduce((s, v, i) => s + Math.abs(v - baseline[i]), 0) / actual.length
  assert.equal(mean, q.meanVsOriginal)
  assert.equal(mean < 12, original)
  console.log(q.id, 'approved pixels match; MAE vs historical:', mean.toFixed(4))
}
