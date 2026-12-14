// ImageMagick and ffmpeg are offline evidence tools. The application does
// not depend on either. Send only the anonymous folder for first scoring.
import { execFileSync } from 'node:child_process'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { match, digest } from './harness.mjs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const arg = (key, other) =>
  process.argv.find((x) => x.startsWith('--' + key + '='))?.slice(key.length + 3) ?? other
const root = arg('out', '.test-output/realism/review')
const blind = root + '/anonymous'
const tag = arg('tag', 'images'),
  after = arg('after', '.'),
  neutral = arg('off', '../flight-realism-a-off'),
  old = arg('before', '../flight-realism-control')
const backend = arg('backend', 'webgl2'),
  profile = arg('profile', 'balanced'),
  kind = arg('kind', 'images')
const prefix = arg('prefix', 'set1')
const keyPath = root + '/key.json'
mkdirSync(blind, { recursive: true })
if (!existsSync(keyPath)) {
  const order = [after, neutral, old].filter((x) => x !== 'skip')
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  writeFileSync(keyPath, JSON.stringify(order) + '\n')
}
const ids = JSON.parse(readFileSync(keyPath, 'utf8'))
const path = (a, d) => join(a, '.test-output', 'realism', d)
const sources = ids.map((a) =>
  path(
    a,
    (a === old ? arg('beforeTag', 'before') : a === neutral ? arg('offTag', tag) : tag) +
      (profile === 'balanced'
        ? ''
        : profile === 'economy' && ['before', 'after'].includes(tag)
          ? '-low'
          : '-' + profile),
  ),
)
const dirs = ids.map((a) => join(path(a, a === old ? 'before-motion' : 'motion'), backend + '-' + profile))
const im = (...args) => execFileSync('convert', ['-limit', 'thread', '2', ...args])
const font = arg('font', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
function sheet(name, rows, w = 476, h = 268) {
  const stack = []
  for (const [label, inputs, crop] of rows) {
    if (inputs.some((p) => !existsSync(p))) throw Error('Missing ' + label)
    const row = []
    for (let i = 0; i < inputs.length; i++) {
      const args = [
        inputs[i],
        ...(crop ? ['-crop', crop, '+repage'] : []),
        '-resize',
        w + 'x' + h,
        '-gravity',
        'center',
        '-extent',
        w + 'x' + h,
        '-gravity',
        'NorthWest',
        '-splice',
        '0x26',
        '-fill',
        '#eaf3f8',
        '-font',
        font,
        '-pointsize',
        '15',
        '-annotate',
        '+9+4',
        String.fromCharCode(65 + i) + '   ' + label,
        '-bordercolor',
        '#131b22',
        '-border',
        '3',
      ]
      row.push('(', ...args, ')')
    }
    stack.push('(', ...row, '+append', ')')
  }
  im(
    '-background',
    '#131b22',
    ...stack,
    '-append',
    '-sampling-factor',
    '4:4:4',
    '-quality',
    '94',
    blind + '/' + prefix + '-' + name + '.jpg',
  )
  console.log('sealed', prefix, name)
}
if (['images', 'sweep', 'plate'].includes(kind)) {
  const meta = sources.map((a) => JSON.parse(readFileSync(join(a, backend + '.json'), 'utf8')).frames)
  const row = (id, label, crop, suffix = '') => {
    const matches = meta.map((x) => x.find((y) => y.id === id))
    for (let i = 1; i < matches.length; i++) match(matches[0], matches[i])
    return [label, sources.map((x) => join(x, backend + '-' + id + suffix + '.png')), crop]
  }
  if (kind === 'plate') {
    for (const [i, group] of arg('rows', 'tour-halo-242,hop-1855').split(';').entries()) {
      sheet(
        (i + 1).toString().padStart(2, '0'),
        group.split(',').map((x) => {
          const [id, crop, suffix = ''] = x.split(':')
          return row(id, id, crop, suffix)
        }),
        +arg('width', 526),
        +arg('height', 296),
      )
    }
    process.exit(0)
  }
  sheet('01', [
    row('tour-prop-2', 'S02 / 002'),
    row('tour-prop-242', 'S02 / 242'),
    row('tour-prop-480', 'S02 / 480'),
  ])
  if (kind === 'sweep') process.exit(0)
  sheet('02', [
    row('park-0', 'S03 / 000'),
    row('hop-1330', 'S04 / 1330'),
    row('hop-1855', 'S04 / 1855'),
    row('hop-4651', 'S04 / 4651'),
  ])
  sheet('03', [
    row('east479-0', 'S05 / +479'),
    row('east481-0', 'S05 / +481'),
    row('glint-242', 'S06 / 242'),
    row('coast-242', 'S06 / shore'),
  ])
  sheet('04', [
    row('threshold-0', 'S04 / threshold'),
    row('tour-halo-242', 'S09 / 242'),
    row('lucid-0', 'S09 / Lucid'),
  ])
  if (profile === 'balanced')
    sheet(
      '05',
      [
        row('park-0', 'S03 / wheels', '820x252+201+458'),
        row('tour-prop-242', 'S02 / skin', '556x306+372+193'),
        row('east481-0', 'S05 / island', '528x313+25+70'),
        row('coast-242', 'S06 / edge', '680x314+200+230'),
      ],
      482,
      247,
    )
}
if (kind === 'deck') {
  const rows = (w) =>
    ['prop', 'glider'].map((c) => [
      'S01 / ' + w + ' / ' + c,
      sources.map((x) => join(x, backend + '-deck-' + w + '-' + c + '.png')),
    ])
  sheet('06', rows(1280))
  sheet('07', rows(390), 288, 625)
}
if (kind === 'motion') {
  for (const id of arg('clips', 'rotation,gear,landing,sweep,glint').split(',')) {
    const reports = dirs.map((a) => JSON.parse(readFileSync(join(a, id, 'motion.json'), 'utf8')))
    const ordered = reports.map((r) =>
      r.frames.map(({ tick, hash, width, height }) => [tick, hash, width, height]),
    )
    for (const r of ordered) assert.deepEqual(r, ordered[0])
    const n = reports[0].count
    const k = [
      0,
      Math.floor(n * 0.35),
      Math.floor(n * 0.5) - 1,
      Math.floor(n * 0.5),
      Math.floor(n * 0.7),
      n - 1,
    ]
    // A vault keeps only six original PNGs. For evenly spaced review
    // poses, decode the missing RGB images from its verified lossless
    // master, never from the 4:2:0 presentation copy. Leave it untouched.
    const stills = dirs.map((d, side) => {
      const source = join(d, id)
      const real = k.map((i) => join(source, String(i).padStart(4, '0') + '.png'))
      if (real.every((name) => existsSync(name))) return real
      const report = reports[side],
        master = join(source, 'master.mkv')
      assert.equal(digest(readFileSync(master)), report.master.hash)
      const target = join(root, 'decoded', id, String(side))
      mkdirSync(target, { recursive: true })
      const where = k.map((j) => 'eq(n\\,' + j + ')').join('+')
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-y',
        '-threads',
        '2',
        '-i',
        master,
        '-vf',
        'select=' + where,
        '-fps_mode',
        'vfr',
        '-pix_fmt',
        'rgb24',
        '-threads',
        '2',
        '-start_number',
        '0',
        join(target, '%d.png'),
      ])
      return k.map((_, index) => join(target, index + '.png'))
    })
    sheet(
      'strip-' + id,
      k.map((i, j) => [id + ' / ' + reports[0].frames[i].tick, stills.map((row) => row[j])]),
      364,
      205,
    )
    const args = dirs.flatMap((d) => ['-i', join(d, id, 'motion.mp4')])
    const stack =
      dirs
        .map(
          (_, i) =>
            '[' +
            i +
            ':v]scale=544:306,drawtext=fontfile=' +
            font +
            ':text=' +
            String.fromCharCode(65 + i) +
            ':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.68[v' +
            i +
            ']',
        )
        .join(';') +
      ';' +
      dirs.map((_, i) => '[v' + i + ']').join('') +
      'hstack=inputs=' +
      dirs.length
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-y',
      ...args,
      '-filter_complex_threads',
      '2',
      '-filter_complex',
      stack,
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      blind + '/' + prefix + '-' + id + '.mp4',
    ])
  }
}
