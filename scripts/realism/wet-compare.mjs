// Assemble two matched three-second original in-game cuts as a portrait
// proof. Only the surrounding matte carries labels. Check every lossless
// video packet against the actual browser PNG before encoding the preview.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { digest } from './harness.mjs'
const option = (name, fallback) =>
  process.argv.find((x) => x.startsWith('--' + name + '='))?.slice(name.length + 3) ?? fallback
const api = option('backend', 'webgl2')
assert.ok(['webgpu', 'webgl2'].includes(api))
const folders = [option('control', '../phone-base'), option('after', '.')].map((r) =>
  resolve(r, '.test-output/realism/wet-film', api),
)
const [a, b] = folders.map((f) => JSON.parse(readFileSync(join(f, 'manifest.json'))))
assert.equal(a.commit, '30d019449ea470623117a2f4ded04fa9061483a9')
assert.notEqual(a.tree, b.tree)
for (const field of ['fps', 'count', 'api', 'adapter', 'browser', 'size'])
  assert.deepEqual(a[field], b[field])
assert.equal(a.count, 180)
assert.equal(a.fps, 60)
const inputs = [],
  labels = ['rotation', 'touchdown'],
  transitions = []
const probe = (...args) =>
  JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-of', 'json', ...args], { encoding: 'utf8' }))
for (const [i, id] of labels.entries()) {
  const left = a.shots[i],
    right = b.shots[i]
  assert.equal(left.id, id)
  for (const k of ['id', 'from', 'pose', 'input']) assert.deepEqual(left[k], right[k])
  for (const [n, shot] of [left, right].entries()) {
    const path = join(folders[n], id + '.mkv')
    assert.equal(digest(readFileSync(path)), shot.sha256)
    const packets = probe(
      '-select_streams',
      'v:0',
      '-show_packets',
      '-show_entries',
      'packet=data_hash',
      '-show_data_hash',
      'sha256',
      path,
    ).packets
    assert.equal(packets.length, a.count)
    assert.equal(shot.frames.length, a.count)
    assert.equal(new Set(shot.frames.map((f) => f.png)).size, a.count, 'Held frame in ' + id)
    for (const [j, packet] of packets.entries()) {
      const row = shot.frames[j]
      assert.equal(packet.data_hash.toLowerCase(), 'sha256:' + row.png)
      assert.equal(row.tick, shot.from + 2 * (j + 1))
      assert.equal(row.state, left.frames[j].state)
    }
    inputs.push('-i', path)
  }
  const boundary = left.frames.findIndex((f) => f.phase !== left.frames[0].phase)
  assert.ok(boundary > 0)
  transitions.push({
    id,
    firstChangedFrame: boundary,
    tick: left.frames[boundary].tick,
    states: digest(left.frames.map((f) => f.state)),
  })
}
const to = join(folders[1], 'Northpoint.mp4')
const header = (label, y, size, color, condition = '1') =>
  "drawtext=font='DejaVu Sans\\:style=Bold':text='" +
  label +
  "':x=48:y=" +
  y +
  ':fontsize=' +
  size +
  ':fontcolor=0x' +
  color +
  ":enable='" +
  condition +
  "'"
const padding = '0x0B1923'
const seq = [
  '[0:v][2:v]concat=n=2:v=1:a=0,fps=60,scale=1080:608:flags=lanczos,setsar=1,pad=1080:1920:0:278:' +
    padding +
    '[top]',
  '[1:v][3:v]concat=n=2:v=1:a=0,fps=60,scale=1080:608:flags=lanczos,setsar=1[lower]',
  '[top][lower]overlay=x=0:y=1030:shortest=1,' +
    [
      header('NORTHPOINT    /    KESTREL P-6', 46, 29, 'CAFF91'),
      header('Takeoff', 94, 69, 'F7FBFC', 'lt(n,180)'),
      header('Touchdown', 94, 69, 'F7FBFC', 'gte(n,180)'),
      header('01    Original wet runway', 212, 36, 'D5E5EE'),
      header('02    Tyre spray and wet reflections', 955, 36, 'CAFF91'),
      header('The nose lifts. Its shadow fades.', 1716, 43, 'F7FBFC', 'lt(n,180)'),
      header('The wheels touch. Spray returns.', 1716, 43, 'F7FBFC', 'gte(n,180)'),
      header(
        'Same camera, wind and controls   /   ' + (api === 'webgl2' ? 'WebGL2' : 'WebGPU'),
        1797,
        30,
        'B9CEDA',
      ),
      'format=yuv420p',
    ].join(',') +
    '[review]',
].join(';')
execFileSync('ffmpeg', [
  '-v',
  'error',
  '-nostdin',
  '-y',
  '-filter_complex_threads',
  '2',
  ...inputs,
  '-filter_complex',
  seq,
  '-map',
  '[review]',
  '-map_metadata',
  '-1',
  '-an',
  '-c:v',
  'libx264',
  '-threads',
  '2',
  '-preset',
  'fast',
  '-crf',
  '15',
  '-movflags',
  '+faststart',
  to,
])
const result = probe(
  '-count_frames',
  '-select_streams',
  'v:0',
  '-show_entries',
  'stream=nb_read_frames,width,height,r_frame_rate,duration',
  to,
).streams[0]
assert.equal(+result.nb_read_frames, 360)
assert.equal(result.width, 1080)
assert.equal(result.height, 1920)
assert.equal(result.r_frame_rate, '60/1')
assert.equal(+result.duration, 6)
const summary = {
  api,
  commits: [a.commit, b.commit],
  frames: 360,
  ticksPerFrame: 2,
  matchedPNGs: 720,
  transitions,
  preview: { ...result, sha256: digest(readFileSync(to)) },
}
writeFileSync(join(folders[1], 'review.json'), JSON.stringify(summary, null, 2) + '\n')
console.log('720 browser PNGs checked, 360 matched states.', result)
