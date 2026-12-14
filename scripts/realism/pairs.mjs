// Matched guest renderer output only. Labels live outside both full frames.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { match } from './harness.mjs'
const [
  before = '../flight-realism-control/.test-output/realism/before',
  candidate = '.test-output/realism/after',
  folder = 'evidence/realism',
] = process.argv.slice(2)
mkdirSync(folder, { recursive: true })
const backend = 'webgl2',
  summary = []
const dirs = [before, candidate]
const logs = dirs.map((d) => JSON.parse(readFileSync(d + '/' + backend + '.json', 'utf8')))
const checksum = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const line = (text, x, y, font, size, color, gravity = 'NorthWest') => [
  '-gravity',
  gravity,
  '-font',
  '/usr/share/fonts/truetype/dejavu/' + font + '.ttf',
  '-pointsize',
  String(size),
  '-fill',
  color,
  '-annotate',
  '+' + x + '+' + y,
  text,
]
const title = 'DejaVuSans-Bold',
  mono = 'DejaVuSansMono',
  bright = '#f8fbff',
  ink = '#111824',
  muted = '#bfd3e7'
for (const [slug, name, aircraft, accent, id] of [
  ['cobalt', 'Cobalt Sound', 'Kestrel P-6', '#8fe8e8', 'tour-prop-242'],
  ['lucid', 'Lucid Reach', 'Halo lift ring', '#e6c5ff', 'tour-halo-242'],
]) {
  const [a, b] = logs.map((x) => x.frames.find((y) => y.id === id))
  match(a, b)
  const { width: w, height: h, profile, tick, inputHash, stateHash, camera, mode, input } = b
  assert.equal(w, 1280)
  assert.equal(h, 720)
  assert.equal(logs[0].browser, logs[1].browser)
  const files = dirs.map((d) => d + '/' + backend + '-' + id + '.png')
  assert.deepEqual(files.map(checksum), [a.sha256, b.sha256])
  const target = folder + '/' + slug + '.jpg'
  const rows = []
  for (const [i, file] of files.entries()) {
    const c = i ? accent : muted
    rows.push(
      '(',
      '-size',
      w + 'x64',
      'xc:' + ink,
      ...line(i ? 'AFTER' : 'BEFORE', 26, 15, title, 27, c),
      ...line(name + '  /  ' + aircraft, 25, 15, title, 26, bright, 'NorthEast'),
      ')',
      file,
    )
  }
  execFileSync('convert', [
    '-limit',
    'thread',
    '2',
    ...rows,
    '(',
    '-size',
    w + 'x58',
    'xc:' + ink,
    ...line('TICK ' + tick + '    ·    SAME CAMERA AND INPUTS', 26, 13, mono, 23, muted),
    ...line('1280 × 720    /    WebGL2    /    Balanced', 26, 13, mono, 23, muted, 'NorthEast'),
    ')',
    '-append',
    '-strip',
    '-sampling-factor',
    '4:4:4',
    '-quality',
    '93',
    target,
  ])
  summary.push({
    slug,
    name,
    aircraft,
    id,
    backend,
    browser: logs[0].browser,
    profile,
    width: w,
    height: h,
    tick,
    input,
    inputHash,
    stateHash,
    camera,
    mode,
    beforePng: a.sha256,
    afterPng: b.sha256,
    jpg: checksum(target),
    sourceFingerprints: logs.map((l) => l.source),
  })
}
writeFileSync(folder + '/paired-stills.json', JSON.stringify(summary, null, 2) + '\n')
