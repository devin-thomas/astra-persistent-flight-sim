// Offline consistency checks for this planning snapshot. No browser, git credentials or npm install.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const txt = name => readFileSync(resolve(here, name), 'utf8')
const digest = (alg, data) => createHash(alg).update(data).digest('hex')
const src = txt('game-dev-vocabulary.md')
const blob = 'blob ' + Buffer.byteLength(src) + '\0' + src
assert.equal(digest('sha1', blob), '528ff7c1da7d76c5dfb58891e9ebe87dfb848bf0')
const rows = src.split('\n').map((s, i) => [i + 1, s]).filter(([, s]) => s.startsWith('- '))
assert.equal(rows.length, 345)
const decisions = txt('DECISIONS.md')
const sections = s => s.match(/^## .+$/gm)
assert.equal(sections(src).length, 17)
assert.deepEqual(sections(src), sections(decisions))
const index = txt('README.md'), proof = txt('PROOF.md')
const shots = new Set([...proof.matchAll(/^### (S\d{2})$/gm)].map(m => m[1]))
assert.equal(shots.size, 19)
const all = readdirSync(resolve(here, '../tickets'))
const ids = new Map()
for (const f of all) {
  const n = Number(/^FLT-(\d{3})-.*\.md$/.exec(f)?.[1])
  if (!n || n > 75) continue
  assert(!ids.has(n), 'Duplicate FLT ' + n)
  ids.set(n, f)
}
assert.equal(ids.size, 75)
const queue = [...index.matchAll(/^\| \[FLT-(\d{3})\]\(\.\.\/tickets\/([^)]+)\) \| [^|]+ \| ([\d, ]+) \|$/gm)]
assert.equal(queue.length, 44)
const files = ['README.md', 'DECISIONS.md', 'PROOF.md', 'TECHNOLOGY.md', '../README.md']
const graph = new Map(), coverage = new Set()
for (const [i, [, number, path, list]] of queue.entries()) {
  const n = +number
  assert.equal(n, i + 32)
  assert.equal(ids.get(n), path)
  const file = '../tickets/' + path
  files.push(file)
  const ticket = txt(file)
  assert(ticket.startsWith('# FLT-' + number + ' | '))
  for (const mark of ['## Work','**Start in:**','**Image:**','**Engineering:**','**Proof:**','## Fallback or stop condition','## Dependencies','## Human actions'])
    assert(ticket.includes(mark), file + ' missing ' + mark)
  const deps = [...ticket.split('## Dependencies\n')[1].split('\n## ')[0].matchAll(/\[FLT-(\d{3})\]\(([^)]+)\)/g)]
  assert.deepEqual(deps.map(m => m[1]).join(', '), list)
  for (const [, d, target] of deps) {
    assert(+d < n && +d !== 31, file + ' invalid dependency ' + d)
    assert.equal(ids.get(+d), target)
  }
  graph.set(n, deps.map(m => +m[1]))
  const used = [...ticket.matchAll(/\[(S\d\d)\]\(\.\.\/graphics\/PROOF.md#(s\d\d)\)/g)]
  assert(used.length)
  for (const [, shot, anchor] of used) {
    assert(shots.has(shot) && anchor === shot.toLowerCase(), file + ' ' + shot)
    coverage.add(shot)
  }
}
assert.deepEqual(coverage, shots)
const core = new Set()
function visit(n) {
  if (n < 32 || core.has(n)) return
  core.add(n)
  graph.get(n).forEach(visit)
}
visit(75)
assert.equal(core.size, 34)
for (let i = 32; i <= 75; i++) assert.equal(core.has(i), i < 64 || i > 73)
const entries = [...decisions.matchAll(/^\| \[(\d+)\]\(game-dev-vocabulary\.md\?plain=1#L(\d+)\) \| (.+?) \| (Core|Test|Lab|Bake|Idea|Later|No) \| ([^|]+) \| \[FLT-(\d+)\]\(\.\.\/tickets\/([^)]+)\) \|$/gm)]
assert.equal(entries.length, rows.length)
const counts = {}
for (const [i, [, l, srcLine, term, kind, why, number, path]] of entries.entries()) {
  assert.equal(l, srcLine)
  assert.deepEqual([+l, '- ' + term], rows[i])
  assert(+number >= 32 && ids.get(+number) === path && why.trim().length > 12)
  assert(txt('../tickets/' + path).includes('[' + term + '](../graphics/game-dev-vocabulary.md?plain=1#L' + l + ')'))
  counts[kind] = (counts[kind] || 0) + 1
}
for (const [k, count] of Object.entries(counts)) assert(decisions.includes('| ' + k + ' | ' + count + ' |'))
let links = 0
for (const file of files) {
  for (const [, dest] of txt(file).matchAll(/\]\(([^)\n]+)\)/g)) {
    if (/^https:/.test(dest)) continue
    const local = dest.split(/[?#]/)[0]
    assert(!local || existsSync(resolve(here, dirname(file), local)), file + ' -> ' + dest)
    links++
  }
}
const receipt = JSON.parse(txt('baseline.json'))
assert.equal(receipt.shots.length, 8)
assert.equal(receipt.baselineJpegSha256, digest('sha256', readFileSync(resolve(here, 'baseline.jpg'))))
console.log({ tickets: queue.length, core: core.size, studies: queue.length - core.size, shots: coverage.size,
  links, sections: sections(src).length, terms: entries.length, counts, baseline: receipt.shots.length })
