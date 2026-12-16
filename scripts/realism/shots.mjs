// Same harness runs against the unmodified first release and the candidate build.
// Pose order: azimuth, elevation (radians), distance (m), vertical FOV (degrees).
export const version = 1
export const viewport = { width: 1280, height: 720 }
export const tour = [
  ['prop', 'sound', -0.31, [-1.12, 0.14, 18, 43], [-0.1, 0.33, 22, 41]],
  ['glider', 'earth', 0.25, [-0.1, 0.32, 35, 43], [1.21, 0.06, 26, 40]],
  ['jet', 'sound', 0.38, [1.26, 0.14, 26, 42], [0.17, 0.38, 22, 43]],
  ['halo', 'dream', -0.26, [0.19, 0.29, 21, 45], [-1.72, -0.09, 15, 44]],
]
export const pose = ([azimuth, elevation, distance, fov], t) => ({
  azimuth,
  elevation,
  distance,
  fov,
  ...(t === undefined ? {} : { t }),
})
const lineup = ['prop', 'glider', 'jet', 'halo']
const departure = (x, y, z, heading = 0) => ({ start: 'air', x, y, z, heading })
export const shots = [
  ...tour.map(([aircraft, world, roll, a, b]) => ({
    id: 'tour-' + aircraft,
    world,
    aircraft,
    controls: { roll, pitch: 0.017 },
    track: [pose(a, 0), pose(b, 4)],
    effects: world === 'dream' ? { dream: 1.65 } : {},
    ticks: [2, 242, 480],
  })),
  { id: 'park', start: 'runway', pose: [1.57, -0.06, 8, 27], crop: [222, 455, 780, 260] },
  { id: 'seat', start: 'runway', camera: 'cockpit' },
  {
    id: 'hop',
    start: 'runway',
    pose: [1.12, 0.076, 10, 37],
    hop: true,
    ticks: [1329, 1330, 1701, 1702, 1854, 1855, 3596, 3597, 4627, 4628, 4650, 4651, 4680, 7080],
  },
  ...[479, 481].map((x) => ({
    id: 'east' + x,
    departure: departure(x, 700, 0),
    pose: [-1.58, 0.63, 28, 45],
  })),
  ...lineup.map((aircraft) => ({
    id: 'ramp-' + aircraft,
    aircraft,
    start: 'runway',
    pose: [0.75, 0.18, 11, 51],
  })),
  ...lineup.map((aircraft) => ({
    id: 'eye-' + aircraft,
    aircraft,
    camera: 'cockpit',
    ticks: [2, 242],
    controls: { roll: 0.31, pitch: 0.015 },
  })),
  { id: 'glint', pose: [-0.42, 0.055, 20, 46], ticks: [2, 242], controls: { roll: -0.18 } },
  { id: 'coast', departure: departure(-820, 125, 580), pose: [-0.65, 0.32, 15, 43], ticks: [2, 242] },
  { id: 'shelf', departure: departure(830, 950, -1180), pose: [-2.03, 0.45, 21, 45] },
  { id: 'threshold', departure: departure(0, 87, 1300), camera: 'chase' },
  { id: 'hangar', departure: departure(-54, 75, 320), pose: [-0.8, 0.62, 16, 56] },
  { id: 'city', world: 'earth', pose: [0.4, 0.5, 21, 52] },
  { id: 'cloud', departure: departure(505, 1470, 2380), pose: [-0.25, -0.12, 18, 44] },
  { id: 'weather', world: 'earth', effects: { living: 2 }, pose: [-0.45, 0.24, 23, 52] },
  { id: 'circuit', activity: 'race', camera: 'chase' },
  { id: 'lucid', world: 'dream', aircraft: 'halo', pose: [0.49, 0.27, 18, 52], effects: { dream: 1.65 } },
  { id: 'overlay', effects: { storm: 1, anatomy: 1, dream: 1 }, pose: [-0.28, 0.14, 19, 48] },
]
export function setupFor(shot, info) {
  const start = shot.start ?? 'air'
  return {
    world: { ...info.worlds[shot.world ?? 'sound'], ...(shot.patch ?? {}) },
    aircraft: info.aircraft[shot.aircraft ?? 'prop'],
    start,
    activity: shot.activity ?? (start === 'runway' ? 'landing' : 'free'),
    ...(shot.departure ? { departure: shot.departure } : {}),
  }
}
export const inspections = [
  {
    id: 'passage',
    world: 'dream',
    aircraft: 'halo',
    departure: departure(167.05158902530272, 437.88655969593674, -821.0145295069563, 2.278778626666556),
    effects: { dream: 0.14 },
    pose: [-0.112, 0.16, 19, 55],
    ticks: [2, 120, 242, 288, 360, 480],
  },
  {
    id: 'read-atlas',
    world: 'earth',
    departure: departure(-1042.46, 403, 1011),
    effects: { atlas: 1 },
    pose: [0.22, 0.16, 22, 52],
    ticks: [2, 242],
  },
  {
    id: 'read-storm',
    departure: departure(1684.88, 490, -559),
    effects: { storm: 1 },
    pose: [0.22, 0.16, 22, 52],
    ticks: [2, 242],
  },
  { id: 'read-wing', effects: { anatomy: 1 }, pose: [1.19, 0.27, 23, 51], ticks: [2, 242] },
  { id: 'read-field', effects: { gpu: 1 }, camera: 'chase', ticks: [2, 242] },
  ...[-1, 1].flatMap((dir) =>
    lineup.map((aircraft) => ({
      id: 'gear' + (dir < 0 ? 'port' : 'starboard') + aircraft,
      aircraft,
      start: 'runway',
      pose: [dir * 1.57, -0.06, aircraft === 'jet' ? 13 : 9, 41],
    })),
  ),
  ...[-481, -479].map((x) => ({
    id: 'west' + -x,
    departure: departure(x, 700, 0),
    pose: [-1.58, 0.63, 28, 45],
  })),
  ...['chase', 'cockpit'].map((camera) => ({
    id: 'hop-' + camera,
    hop: true,
    start: 'runway',
    camera,
    ticks: [1329, 1330, 1701, 1702, 1854, 1855, 2220, 3596, 3597, 4627, 4628, 4650, 4651, 4680, 7080],
  })),
  { id: 'rotation', hop: true, start: 'runway', pose: [1.12, 0.076, 10, 37], ticks: [2220] },
  {
    id: 'channel',
    departure: departure(0, 300, 1600),
    track: [pose([-1.2, 0.25, 26, 45], 0), pose([1.2, 0.25, 26, 45], 4)],
    ticks: [2, 160, 242, 320, 480],
  },
  { id: 'nadir', departure: departure(0, 300, 1600), pose: [0, 1.47, 26, 45] },
  { id: 'skim', departure: departure(0, 300, 1600), pose: [-0.43, 0.065, 26, 45] },
  ...['dream', 'sound'].flatMap((world) =>
    [false, true].map((on) => ({
      id: world + '-rings-' + Number(on),
      world,
      aircraft: 'halo',
      effects: on ? { dream: 1.65 } : {},
      pose: [0.19, 0.29, 21, 45],
      ticks: [2, 242],
    })),
  ),
  ...[714, 2911].flatMap((seed) =>
    ['dream', 'sound'].flatMap((world) =>
      [false, true].map((on) => ({
        id: 'arc-' + world + '-' + seed + '-' + Number(on),
        world,
        patch: { seed },
        aircraft: 'halo',
        effects: on ? { dream: 1.65 } : {},
        pose: [0.19, 0.29, 21, 45],
        ticks: [2],
      })),
    ),
  ),
  ...[0, 240].map((structures) => ({
    id: 'limit-' + structures,
    world: 'dream',
    patch: { structures },
    aircraft: 'halo',
    effects: { dream: 1.65 },
    pose: [-0.14, 0.299, 25, 51],
    ticks: [2, 242],
  })),
  ...[550, 1450, 2800].map((y) => ({
    id: 'weather' + y,
    world: 'earth',
    effects: { living: 1 },
    departure: departure(0, y, 1600),
    pose: [-0.32, 0.1, 21, 43],
  })),
  ...['sound', 'dream', 'earth'].flatMap((world) =>
    lineup.map((aircraft) => ({
      id: 'cross-' + world + '-' + aircraft,
      world,
      aircraft,
      pose: [-0.78, 0.21, aircraft === 'glider' ? 27 : 19, 47],
      ticks: [120],
    })),
  ),
]

// Authoritative sequence, starting tick and frame count for both capture and verification.
const list = [...shots, ...inspections]
const by = (id) => list.find((x) => x.id === id)
export const movies = [
  ['rotation', by('hop'), 1270, 60],
  ['gear', by('hop'), 1794, 60],
  ['landing', by('hop'), 4590, 60],
  ['contact', by('hop-chase'), 4580, 90],
  ['seat', by('hop-cockpit'), 1260, 90],
  ['sweep', by('tour-prop'), 182, 60],
  ['pan', by('channel'), 0, 240],
  ['glint', by('channel'), 82, 60],
  [
    'west',
    { ...by('east481'), departure: { start: 'air', x: -441, y: 700, z: 0, heading: Math.PI * -0.5 } },
    0,
    132,
  ],
  [
    'east',
    { ...by('east479'), departure: { start: 'air', x: 441, y: 700, z: 0, heading: Math.PI * 0.5 } },
    0,
    132,
  ],
  ['cloud', by('cloud'), 0, 90],
  ['dream', by('tour-halo'), 160, 90],
  ['passage', by('passage'), 0, 240],
  ...shots.filter((x) => x.id.startsWith('tour-')).map((s) => [s.id, s, 0, 240]),
]
