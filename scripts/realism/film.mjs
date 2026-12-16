// The plates and movie checker consume the original RGBA capture receipts.
// They never launch the flight, synthesize intermediate frames, or grade RGB.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, createReadStream } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { digest } from './harness.mjs'
import { shots, movies, version as expected } from './shots.mjs'
const arg = (k, v) => process.argv.find((x) => x.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v
const before = arg('before', '../flight-realism-control/.test-output/realism/before-motion')
const after = arg('after', '.test-output/realism/motion')
const destination = arg('to', '.test-output/realism/proof')
const includeExtras = process.argv.includes('--extras')
const show = process.argv.includes('--reel')
const pick = arg('reel-source', 'webgl2-balanced')
const exec = (p, ...args) => execFileSync(p, ['-v', 'error', ...args], { encoding: 'utf8' }).trim()
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
async function hash(file) {
  const h = createHash('sha256')
  for await (const part of createReadStream(file)) h.update(part)
  return h.digest('hex')
}
const ids = shots.filter((s) => s.id.startsWith('tour-')).map((s) => s.id)
const poses = movies.map(([id]) => id).filter((id) => !ids.includes(id))
const partial = process.argv.includes('--available')
const missing = { tours: [], cuts: [] }
assert.equal(poses.length, 13)
if (partial) {
  assert.ok(
    !show && includeExtras && process.argv.includes('--decode'),
    'Use --available with --decode --extras, not --reel',
  )
}
const apis = ['webgl2', 'webgpu'],
  profiles = ['economy', 'balanced', 'enhanced', 'extreme']
const backends = apis.flatMap((api) => profiles.map((profile) => api + '-' + profile))
assert.ok(backends.includes(pick))
const single = arg('only', null)
if (single) assert.ok(!partial && backends.includes(single))
const receipts = [],
  canon = new Map(),
  identities = new Set(),
  engines = new Set()
mkdirSync(destination, { recursive: true })
for (const set of single ? [single] : backends) {
  const [api, quality] = set.split('-')
  for (const id of includeExtras && quality === 'balanced' ? [...ids, ...poses] : ids) {
    const dirs = [before, after].map((folder) => join(folder, set, id))
    // Partial review lists absent cells. Malformed or mismatched receipts
    // still fail hard. The full check never accepts a missing take.
    if (partial && !dirs.every((dir) => existsSync(join(dir, 'motion.json')))) {
      missing[ids.includes(id) ? 'tours' : 'cuts'].push(set + '/' + id)
      continue
    }
    const [control, build] = dirs.map((dir) => read(join(dir, 'motion.json')))
    const { count, from, shot, size, browser, version } = control
    assert.equal(version, expected)
    assert.deepEqual(
      [id, shot, from, count],
      movies.find(([key]) => key === id),
    )
    assert.equal(build.dirty, false)
    for (const k of [
      'backend',
      'profile',
      'size',
      'browser',
      'adapter',
      'shot',
      'setup',
      'from',
      'count',
      'id',
      'version',
      'frameRate',
      'ticksPerFrame',
    ])
      assert.deepEqual(control[k], build[k], set + ' ' + id + ' ' + k)
    assert.equal(control.commit, 'b336c3c29a5201a614a36c88eec559d709f44657')
    assert.equal(control.backend, api)
    assert.equal(control.profile, quality)
    assert.deepEqual(size, { width: 1280, height: 720 })
    assert.equal(control.id, id)
    assert.equal(control.frameRate, 60)
    assert.equal(control.ticksPerFrame, 2)
    if (ids.includes(id)) {
      assert.equal(count, 240)
      assert.deepEqual(
        shot,
        shots.find((s) => s.id === id),
      )
      assert.equal(from, 0)
    }
    const receipt = {
      id,
      api,
      quality,
      browser,
      version,
      // The exact adapter must match; a published receipt need not fingerprint it.
      from,
      count,
      hz: 60,
      shotHash: digest({ shot, setup: control.setup }),
      frames: 0,
      control: control.commit,
      candidate: build.commit,
    }
    identities.add(build.commit)
    engines.add(browser)
    const states = []
    const [w, h] = [control.frames[0].width, control.frames[0].height]
    receipt.raster = [w, h]
    for (let i = 0; i < count; i++) {
      const a = control.frames[i],
        b = build.frames[i]
      assert.equal(a.tick, from + (i + 1) * 2)
      assert.equal(a.index, i)
      assert.equal(a.width, w)
      assert.equal(a.height, h)
      for (const key of ['index', 'tick', 'hash', 'x', 'y', 'z', 'agl', 'width', 'height'])
        assert.deepEqual(a[key], b[key], id + ' mismatch ' + key + ' ' + i)
      states.push(a.hash)
      receipt.frames++
    }
    receipt.stateStream = digest(states)
    if (canon.has(id)) assert.equal(canon.get(id), receipt.stateStream, 'state drift between render paths')
    canon.set(id, receipt.stateStream)
    for (const [i, movie] of [control, build].entries()) {
      const dir = dirs[i]
      assert.equal(movie.frames.length, count)
      const video = join(dir, 'motion.mp4')
      assert.equal(movie.videoHash, await hash(video))
      const stream = JSON.parse(
        exec(
          'ffprobe',
          '-count_frames',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=width,height,r_frame_rate,nb_read_frames',
          '-of',
          'json',
          video,
        ),
      ).streams[0]
      assert.equal(stream.r_frame_rate, '60/1')
      assert.equal(+stream.nb_read_frames, count)
      assert.equal(stream.width, w + (w & 1))
      assert.equal(stream.height, h + (h & 1))
      if (movie.master) {
        const file = join(dir, 'master.mkv')
        assert.equal(movie.master.hash, await hash(file))
        if (process.argv.includes('--decode'))
          assert.equal(
            movie.master.raw,
            exec(
              'ffmpeg',
              '-threads',
              '2',
              '-i',
              file,
              '-pix_fmt',
              'rgb24',
              '-hash',
              'sha256',
              '-f',
              'hash',
              '-',
            ),
          )
      } else if (ids.includes(id)) throw Error('Missing RGB master for ' + id)
      const keys = movie.master?.pngIndices ?? movie.frames.map((f) => f.index)
      for (const n of keys)
        assert.equal(movie.frames[n].png, await hash(join(dir, String(n).padStart(4, '0') + '.png')))
      const unique = new Set(movie.frames.map((f) => f.png)).size
      if (ids.includes(id)) assert.equal(unique, count)
      receipt[i ? 'new' : 'old'] = {
        mp4: movie.videoHash,
        // Early controls pre-date the vault. Exact per-frame PNG hashes
        // above authenticate every retained frame; hash the decoded RGB too.
        rgb:
          movie.master?.raw ??
          exec(
            'ffmpeg',
            '-threads',
            '2',
            '-framerate',
            '60',
            '-i',
            join(dir, '%04d.png'),
            '-frames:v',
            String(count),
            '-pix_fmt',
            'rgb24',
            '-hash',
            'sha256',
            '-f',
            'hash',
            '-',
          ),
        pngStream: digest(movie.frames.map((f) => f.png)),
        unique,
        keptPng: keys,
        stream,
      }
    }
    receipts.push(receipt)
    console.log(set, id, count + ' matched poses')
  }
}
assert.equal(engines.size, 1, 'mixed browser builds')
assert.equal(identities.size, 1, 'mixed app sources')
const total = receipts.reduce((sum, x) => sum + x.count, 0)
const tours = receipts.filter((r) => ids.includes(r.id))
const complete = !single && tours.length === 32 && (!includeExtras || receipts.length === 58)
if (partial) {
  assert.equal(tours.length + missing.tours.length, 32)
  assert.equal(receipts.length - tours.length + missing.cuts.length, 26)
}
const result = {
  complete,
  ...(partial ? { missing } : {}),
  cells: tours.length,
  pairs: total,
  fixture: 'camera and controls at 120 Hz simulation, one output every two ticks; no retiming or seek draws',
  extras: receipts.length - tours.length,
  receipts,
}
writeFileSync(
  join(destination, 'films' + (partial ? '-available' : '') + (single ? '-' + single : '') + '.json'),
  JSON.stringify(result, null, 2) + '\n',
)
console.log(tours.length, 'of 32 official pairs;', total, 'matched states including any extras')
if (!show) process.exit(0)
assert.ok(!single || single === pick)
const labels = [
  ['Kestrel P-6', 'Cobalt Sound', 'Sun glint, canopy and wing root'],
  ['Zephyr 18', 'Earth  /  KSAT', 'Airfoil, farmland and the horizon'],
  ['Vector J-2', 'Cobalt Sound', 'Turbine housings and the distant ridge'],
  ['Halo lift ring', 'Lucid Reach', 'Machined ducts and mineral shelves'],
]
const extent = '0x0e141e'
const label = (s, n, x, y, font, color = '0xd7dee9') =>
  'drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans' +
  font +
  '.ttf:fontsize=' +
  n +
  ':x=' +
  x +
  ':y=' +
  y +
  ':fontcolor=' +
  color +
  ":text='" +
  s +
  "'"
const width = 1280,
  height = 720,
  preset = ['-threads', '3', '-preset', 'veryfast', '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p']
const cuts = []
for (const [i, id] of ids.entries()) {
  const [craft, place, cue] = labels[i]
  const file = join(destination, 'part' + i + '.mp4')
  const inputs = [before, after].flatMap((folder) => [
    '-threads',
    '2',
    '-i',
    join(folder, pick, id, 'master.mkv'),
  ])
  const graph = [
    '[0:v]setpts=N/(60*TB),split=2[a][ac]',
    '[1:v]setpts=N/(60*TB),split=2[b][bc]',
    '[a]scale=640:360:flags=lanczos[af]',
    '[b]scale=640:360:flags=lanczos[bf]',
    '[ac]crop=640:216:320:252[aw]',
    '[bc]crop=640:216:320:252[bw]',
    '[af][bf]hstack=inputs=2[wide]',
    '[aw][bw]hstack=inputs=2[detail]',
    '[wide][detail]vstack=inputs=2,pad=1280:720:0:82:color=' +
      extent +
      ',' +
      [
        'drawbox=x=0:y=440:w=1280:h=4:c=' + extent + ':t=fill',
        'drawbox=x=638:y=82:w=4:h=576:c=' + extent + ':t=fill',
        label(
          'ASTRA    /    0' + (i + 1) + '    /    ' + place.toUpperCase(),
          17,
          24,
          15,
          'Mono',
          '0x90a7ba',
        ),
        label(craft, 29, 22, 41, '-Bold', '0xf5f8fc'),
        label('BEFORE', 18, 524, 47, '-Bold', '0xbac5d1'),
        label('AFTER', 18, 666, 47, '-Bold', '0x80e4c7'),
        label('SAME FLIGHT   /   SAME VIEW', 17, 'w-tw-22', 47, 'Mono', '0x90a7ba'),
        label('1x crop    /    ' + cue, 20, 22, 680, '-Bold'),
        label(
          pick.replace('webgl2-balanced', 'WebGL2   /   Balanced') + '   /   60 fps render',
          18,
          'w-tw-22',
          681,
          'Mono',
          '0x90a7ba',
        ),
        'format=yuv420p',
      ].join(',') +
      '[out]',
  ].join(';')
  exec(
    'ffmpeg',
    '-y',
    '-filter_complex_threads',
    '2',
    ...inputs,
    '-filter_complex',
    graph,
    '-map',
    '[out]',
    '-an',
    '-r',
    '60',
    '-frames:v',
    '240',
    ...preset,
    file,
  )
  cuts.push(file)
}
const reel = join(destination, 'four-flights.mp4')
const list = join(destination, 'parts.txt')
writeFileSync(list, cuts.map((_, i) => 'file part' + i + '.mp4').join('\n') + '\n')
exec('ffmpeg', '-y', '-f', 'concat', '-safe', '1', '-i', list, '-c', 'copy', '-movflags', '+faststart', reel)
const data = JSON.parse(
  exec(
    'ffprobe',
    '-count_frames',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=width,height,nb_read_frames,r_frame_rate,avg_frame_rate,duration',
    '-of',
    'json',
    reel,
  ),
).streams[0]
assert.equal(+data.nb_read_frames, 960)
assert.equal(data.r_frame_rate, '60/1')
assert.equal(data.width, width)
assert.equal(data.height, height)
const frames = exec(
  'ffmpeg',
  '-threads',
  '2',
  '-i',
  reel,
  '-pix_fmt',
  'rgb24',
  '-hash',
  'sha256',
  '-f',
  'framehash',
  '-',
)
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split(',').at(-1).trim())
assert.equal(new Set(frames).size, 960)
writeFileSync(
  join(destination, 'four-flights.json'),
  JSON.stringify(
    {
      source: pick,
      ...data,
      unique: frames.length,
      sha256: await hash(reel),
      inputPairs: receipts
        .filter((r) => r.api + '-' + r.quality === pick && ids.includes(r.id))
        .map((r) => r.stateStream),
    },
    null,
    2,
  ) + '\n',
)
console.log(data, reel)
