import { networkPanel } from './network.ts'
import { cardSelector, openCard } from './postcard.ts'
import { pilotPanel } from './agent.ts'
import { patterns, Pattern } from '../experiments/loom.ts'
import { select } from './html.ts'
import { el, h, button, range, input } from './html.ts'
import { catalog, keys, Experiment } from '../experiments/registry.ts'
import type { Runtime } from './runtime.ts'
import type { UI } from './ui.ts'
import { dream } from '../engine/world.ts'
import { worldAt } from '../providers/airports.ts'
import { atlasField, nearest, quakeField } from '../experiments/fields.ts'
import { exhibitLink, type Site } from '../providers/contracts.ts'
import { distance } from '../engine/activity.ts'
import { HZ } from '../engine/sim.ts'
import { num } from './panels.ts'
import { download, tracking } from '../experiments/director.ts'

export function gallery(rt: Runtime, entry: 'lab' | 'flight' | 'show') {
  const r = rt.registry
  const pieces = keys
    .map((id, i) => {
      const item = catalog[id],
        on = r.activeIn(id)
      return (
        '<section class="show-item" data-piece="' +
        id +
        '"><div><span class="serial">' +
        String(i + 1).padStart(2, '0') +
        '</span><h3>' +
        item.title +
        '</h3></div><p>' +
        item.line +
        '</p>' +
        (entry === 'show'
          ? button('show:' + id, 'Fly showcase', 'accent')
          : button('toggle:' + id, on ? 'Remove' : 'Add to flight', on ? 'accent' : '')) +
        (entry === 'show' && id === 'living' && rt.menu && !rt.playback && !rt.connected
          ? '<p>Northpoint · 59 seconds. Ride along in the Kestrel. Simulated rain, 20% of recorded wind. Steer to take over.</p>' +
            button('agent:wet', 'Watch wet takeoff and landing')
          : '') +
        (entry === 'lab' && on ? range('value_' + id, item.parameter, r.parameter(id), 0.1, 2.5, 0.05) : '') +
        (entry !== 'show' && on ? button('studio:' + id, 'Open controls') : '') +
        '</section>'
      )
    })
    .join('')
  return (
    '<div class="row">' +
    (entry === 'show' ? button('flight', 'Combine in flight') : button('shows', 'Fly one showcase')) +
    (entry === 'lab' ? button('flight', 'Experiment controls') : button('lab', 'Tune in Lab')) +
    button('clearAll', 'Clear effects') +
    '</div><div class="gallery">' +
    pieces +
    '</div>'
  )
}
function safeLink(site: Site) {
  const link = exhibitLink(site)
  return link
    ? '<a href="' + link + '" rel="noopener noreferrer" target="_blank">Read on Wikipedia ↗</a>'
    : 'Synthetic marker'
}
export function atlasList(rt: Runtime) {
  return (
    cardSelector(rt) +
    '<h3>Internet Atlas</h3><p>Choose an article to start an approach. Stem ticks mark 20 m. Titles below link to the source only when you choose to open it. Article titles and coordinates: Wikipedia contributors, CC BY-SA 4.0.</p>' +
    rt.data.payload.atlas
      .map(
        (site, i) =>
          '<div class="row">' + button('article:' + i, site.title) + ' ' + safeLink(site) + '</div>',
      )
      .join('')
  )
}
function detail(rt: Runtime, id: Experiment) {
  const r = rt.registry,
    c = catalog[id],
    d = rt.data.payload
  const head = '<p>' + h(c.line) + '</p>' + range('value_' + id, c.parameter, r.parameter(id), 0.1, 2.5, 0.05)
  let html = ''
  if (id === 'living')
    html =
      '<p>' +
      h(d.weather.station) +
      ' · ' +
      d.weather.speed.toFixed(1) +
      ' knots from ' +
      d.weather.direction.toFixed(0) +
      '°. Cloud fraction ' +
      d.weather.clouds.toFixed(2) +
      '. Gusts and updrafts are simulated. The station supplies wind and cloud cover, not rain. Preview showers locally without changing the flight or sharing them in replays.</p>' +
      (rt.playback
        ? ''
        : button(
            'showers',
            rt.showersAt === null ? 'Preview simulated showers' : 'Clear simulated showers',
          )) +
      (rt.showersAt === null || rt.playback || rt.connected || rt.menu
        ? ''
        : '<p>Orbit low to see the reflection. Start rolling to throw spray from the wheels. These exterior effects reset when you change quality. Reflections add a render pass.</p>' +
          '<div class="row">' +
          button(
            'puddles',
            ['runway', 'both'].includes(rt.view.rainMode)
              ? 'Remove runway reflection'
              : 'Reflect aircraft on runway',
          ) +
          button(
            'beads',
            ['glass', 'both'].includes(rt.view.rainMode) ? 'Clear canopy beads' : 'Bead water on canopy',
          ) +
          (rt.reduced || rt.quality.resolution < 100
            ? '<p>Wheel spray needs Balanced or higher with Reduce motion off.</p>'
            : button('spray', rt.view.sprayEnabled ? 'Hide wheel spray' : 'Show wheel spray')) +
          '</div>') +
      button('sources', 'Choose data mode')
  if (id === 'atlas') html = atlasList(rt)
  if (id === 'dream')
    html =
      '<p>Seed ' +
      rt.flight.world.config.seed +
      '. Pitch rises with altitude. Banking detunes the harmonics. The light traces follow a Lorenz attractor.</p>' +
      button('audio', rt.score.context ? 'Stop sound' : 'Play synthesized sound') +
      button('dreamworld', 'Enter Lucid Reach')
  if (id === 'storm')
    html =
      '<p>This is a scale model, not a hazard map. Each tick marks one magnitude unit (87 m of height, with a 20 m minimum stem). Pink marks M 5 and up. The ring radius is 18 m plus twice the square root of depth in km, using zero for negative depths. Each degree of longitude maps to 16 m east and latitude to 27 m north. Spread changes the spacing, not the measurements.</p>' +
      button('sources', 'Inspect data') +
      d.quakes
        .map((q, i) =>
          button('quake:' + i, 'M ' + q.mag + ' · ' + q.lat.toFixed(2) + '°, ' + q.lon.toFixed(2) + '°'),
        )
        .join('')
  if (id === 'anatomy')
    html =
      '<p>Green lift tilts with bank. Pink weight points down. Blue thrust follows the nose. Yellow drag opposes airspeed. One aircraft weight spans five meters at 1× scale. White streamlines illustrate flow, not CFD.</p><p>Reduce power and pull back: the angle of attack rises until flow breaks away and lift falls.</p>'
  if (id === 'director') html = cameraControls(rt)
  if (id === 'pilot') html = pilotPanel()
  if (id === 'gpu')
    html =
      '<p>This analysis panel uses its own WebGL2 feedback texture. It does not change the wind or water. The main scene may still run on WebGPU. The timer measures CPU submission, not GPU completion. If the field context fails, flight stays active.</p>' +
      select('pattern', 'Field', Object.fromEntries(patterns.entries()), rt.playground.pattern) +
      select(
        'fieldPanel',
        'Display',
        { 0: 'Left panel', 1: 'Right panel', 2: 'Full art' },
        rt.playground.panel,
      ) +
      button('runField', 'Apply field', 'accent') +
      button('settings', 'Change grid or density') +
      button('safe', 'Cancel and recover')
  return (
    head +
    html +
    '<div id="extension"></div><div class="row">' +
    button('continue', 'Return to flight', 'accent') +
    button('toggle:' + id, 'Remove') +
    button('flight', 'More experiments') +
    '</div>'
  )
}
function cameraControls(rt: Runtime) {
  const { director: d, view } = rt
  return (
    '<p>Switch to orbit, drag for a new angle, then save it at a time in seconds. Playback starts from the current flight tick.</p>' +
    '<div class="pair">' +
    input('keyTime', 'Time · seconds', d.sequence.frames.at(-1)!.t + 4, 0, 86400) +
    input('keyFov', 'Lens · degrees', view.pose.fov, 17, 110) +
    input('keyYaw', 'Orbit · radians', view.pose.azimuth, -500, 500) +
    input('keyPitch', 'Elevation · radians', view.pose.elevation, -1.5, 1.5) +
    input('keyRange', 'Distance · m', view.pose.distance, 3, 1800) +
    '</div>' +
    '<div class="row">' +
    button('key', 'Set keyframe') +
    button('orbit', 'Orbit view') +
    button('track', 'Play track', 'accent') +
    button('example', 'Restore example') +
    '</div>' +
    '<div class="row">' +
    d.sequence.frames.map((f, i) => button('keyframe:' + i, f.t + ' s')).join('') +
    '</div>' +
    '<p>Choose a time button to edit an existing frame. Frame rate depends on the browser and hardware. Video requests 60 fps and records the scene without menus.</p>' +
    '<div class="row">' +
    button('exportTrack', 'Export track') +
    button('still', 'Save PNG') +
    button('film', d.recorder ? 'Stop & save video' : 'Record video') +
    '</div>'
  )
}
export function openStudio(ui: UI, id: Experiment) {
  const rt = ui.rt
  ui.show('studio:' + id, catalog[id].title, detail(rt, id))
  networkPanel(ui)
}
export function jump(rt: Runtime, p: { x: number; y: number; z: number }) {
  const f = rt.flight
  rt.load({
    ...f.setup,
    start: 'air',
    departure: { x: p.x, y: Math.max(p.y + 12, 40), z: p.z + 410, heading: 0, start: 'air' },
  })
}
export async function studioAction(ui: UI, action: string) {
  const rt = ui.rt,
    r = rt.registry,
    d = rt.director
  const [op, arg] = action.split(':')
  if (op === 'shows' || op === 'flight') {
    ui.show(
      op,
      op === 'shows' ? 'Showcases' : 'Experiments in flight',
      gallery(rt, op === 'shows' ? 'show' : 'flight'),
    )
    return true
  }
  if (op === 'show' || op === 'toggle' || op === 'studio') {
    const id = Experiment.parse(arg)
    if (op === 'show') {
      r.clear()
      const world =
        id === 'living' || id === 'atlas' ? worldAt('KSAT') : id === 'dream' ? dream : rt.flight.setup.world
      rt.load({ aircraft: rt.flight.aircraft, world, start: 'air', activity: 'free' })
      r.set(id)
      ui.fly()
      if (['split', 'skies', 'pilot', 'gpu'].includes(id)) openStudio(ui, id)
    } else if (op === 'toggle') {
      if (r.activeIn(id)) r.remove(id)
      else r.set(id)
      if (rt.activePanel === 'lab') {
        ui.do('lab')
        el('labs')
          .querySelector('[data-piece="' + id + '"]')
          ?.scrollIntoView({ block: 'nearest' })
      } else ui.do('flight')
    } else {
      if (!r.activeIn(id)) r.set(id)
      openStudio(ui, id)
    }
    return true
  }
  switch (op) {
    case 'card':
      openCard(ui, num('cardSite'))
      break
    case 'runField':
      rt.playground.pattern = Pattern.parse(num('pattern'))
      rt.playground.panel = Math.min(2, Math.max(0, Math.round(num('fieldPanel'))))
      ui.fly()
      break
    case 'continue':
      ui.fly()
      break
    case 'clearAll':
      r.clear()
      ui.do('flight')
      break
    case 'dreamworld':
      rt.load({ ...rt.flight.setup, departure: undefined, world: dream })
      ui.fly()
      break
    case 'spray':
      if (
        rt.showersAt !== null &&
        !rt.playback &&
        !rt.connected &&
        !rt.menu &&
        r.activeIn('living') &&
        !rt.reduced &&
        rt.quality.resolution >= 100
      ) {
        rt.view.sprayEnabled = !rt.view.sprayEnabled
        openStudio(ui, 'living')
      }
      break
    case 'puddles':
    case 'beads': {
      if (rt.showersAt === null || rt.playback || rt.connected || rt.menu || !r.activeIn('living')) break
      const wet = rt.view.rainMode
      const mirror = ['runway', 'both'].includes(wet) !== (op === 'puddles')
      const drops = ['glass', 'both'].includes(wet) !== (op === 'beads')
      rt.view.rainMode = mirror ? (drops ? 'both' : 'runway') : drops ? 'glass' : 'off'
      openStudio(ui, 'living')
      break
    }
    case 'showers':
      rt.view.clearRainStudies()
      if (r.activeIn('living') && !rt.playback)
        rt.showersAt = rt.showersAt === null ? rt.flight.state.tick : null
      openStudio(ui, 'living')
      break
    case 'audio':
      if (rt.score.context) rt.score.stop()
      else await rt.score.begin()
      ui.fly()
      break
    case 'article': {
      const site = rt.data.payload.atlas[Number(arg)]
      if (!site) throw new Error('Exhibit unavailable')
      if (rt.data.history.atlas.mode !== 'live' || rt.flight.setup.world.kind !== 'earth') {
        const world = worldAt('KSAT')
        if (rt.flight.setup.world.runway.name !== world.runway.name)
          rt.load({ ...rt.flight.setup, departure: undefined, world })
      }
      const p = atlasField([site], rt.flight.world, r.parameter('atlas'))[0]
      r.set('atlas', r.parameter('atlas'))
      jump(rt, p)
      rt.sculpture.focus = 'atlas:' + arg
      ui.fly()
      break
    }
    case 'quake': {
      const p = quakeField(rt.data.payload.quakes, rt.flight.world, r.parameter('storm'))[Number(arg)]
      if (!p) throw new Error('Event unavailable')
      jump(rt, { ...p, y: p.y + p.height + 35 })
      rt.sculpture.focus = 'quake:' + arg
      ui.fly()
      break
    }
    case 'keyframe': {
      const f = d.sequence.frames[Number(arg)]
      for (const [key, n] of Object.entries({
        keyTime: f.t,
        keyFov: f.fov,
        keyYaw: f.azimuth,
        keyPitch: f.elevation,
        keyRange: f.distance,
      }))
        el<HTMLInputElement>(key).value = String(n)
      break
    }
    case 'key':
      d.add(
        { azimuth: num('keyYaw'), elevation: num('keyPitch'), distance: num('keyRange'), fov: num('keyFov') },
        num('keyTime'),
      )
      openStudio(ui, 'director')
      break
    case 'example':
      d.sequence = structuredClone(tracking)
      openStudio(ui, 'director')
      break
    case 'orbit':
      rt.camera('orbit')
      ui.fly()
      break
    case 'track':
      d.start = rt.flight.state.tick
      rt.camera('director')
      ui.fly()
      break
    case 'exportTrack':
      download(
        'astra-track.json',
        new Blob([JSON.stringify(d.sequence, null, 2)], { type: 'application/json' }),
      )
      break
    case 'still':
      download('astra-flight.png', await rt.still())
      break
    case 'film':
      if (d.recorder) {
        const clip = await d.end()
        download('astra.' + (clip.type.includes('mp4') ? 'mp4' : 'webm'), clip)
        openStudio(ui, 'director')
      } else {
        ui.fly()
        d.begin(rt.g.canvas)
      }
      break
    default:
      return false
  }
  return true
}

export function instruments(rt: Runtime) {
  const elBox = el('instruments'),
    r = rt.registry,
    f = rt.flight,
    s = f.state,
    o = rt.data
  elBox.hidden = rt.menu || !r.active.size
  if (elBox.hidden) return
  const signature = Array.from(r.active.keys()).join(',')
  if (signature !== elBox.dataset.active) {
    elBox.dataset.active = signature
    elBox.innerHTML =
      Array.from(r.active.keys())
        .map(
          (id) =>
            '<div class="readout">' +
            button('studio:' + id, catalog[id].title) +
            '<span id="read_' +
            id +
            '"></span></div>',
        )
        .join('') + button('flight', 'Combine')
  }
  const put = (id: Experiment, text: string) => {
    const node = el('read_' + id)
    if (node && node.textContent !== text) node.textContent = text
  }
  const mode = (source: 'weather' | 'atlas' | 'quakes') =>
    o.history[source].mode +
    (o.history[source].freshness === 'stale' ? ' · stale' : '') +
    (o.history[source].error ? ' · fallback' : '')
  if (r.activeIn('gpu') && rt.playground.surface) {
    const x = rt.playground.surface
    put(
      'gpu',
      patterns[rt.playground.pattern] +
        ' · ' +
        x.label +
        '\n' +
        x.textureSize +
        '² · ' +
        x.elapsed.toFixed(2) +
        ' ms submit · pass ' +
        x.frame,
    )
  }
  if (r.activeIn('living'))
    put(
      'living',
      mode('weather') +
        (rt.showersAt !== null && !rt.playback ? ' · simulated rain' : '') +
        ' · ' +
        o.payload.weather.station +
        '\n' +
        o.payload.weather.speed.toFixed(0) +
        ' kt from ' +
        o.payload.weather.direction.toFixed(0) +
        '°',
    )
  if (r.activeIn('atlas')) {
    const n = nearest(atlasField(o.payload.atlas, f.world, r.parameter('atlas')), s)
    if (n)
      put(
        'atlas',
        mode('atlas') +
          ' · ' +
          (distance(s, n) < 170 ? 'Reached' : 'Nearest') +
          '\n' +
          n.site.title +
          ' · ' +
          Math.round(distance(s, n)) +
          ' m',
      )
  }
  if (r.activeIn('storm')) {
    const n = nearest(quakeField(o.payload.quakes, f.world, r.parameter('storm')), s)
    if (n)
      put(
        'storm',
        mode('quakes') +
          ' · ' +
          o.payload.quakes.length +
          ' events · model\nM ' +
          n.mag +
          ' · ' +
          n.km.toFixed(1) +
          ' km depth\n' +
          Math.round(n.height) +
          ' m tall · ' +
          Math.round(n.radius) +
          ' m radius',
      )
  }
  if (r.activeIn('anatomy')) {
    const v = s.forces
    put(
      'anatomy',
      'Lift ' +
        Math.round(v.lift) +
        ' N · Weight ' +
        Math.round(v.weight) +
        ' N\nThrust ' +
        Math.round(v.thrust) +
        ' N · Drag ' +
        Math.round(v.drag) +
        ' N\n' +
        v.load.toFixed(2) +
        ' g · α ' +
        ((v.aoa * 180) / Math.PI).toFixed(1) +
        '°\nFlow lines: illustration',
    )
  }
  if (r.activeIn('dream'))
    put('dream', 'Seed ' + f.setup.world.seed + ' · ' + (rt.score.context ? 'Sound on' : 'Tap for sound'))
  if (r.activeIn('split')) put('split', rt.connected ? 'Paired · ' + s.tick : 'Local instruments · ' + s.tick)
  if (r.activeIn('skies') && !rt.connected) put('skies', 'Solo · open to connect')
  if (r.activeIn('pilot')) put('pilot', (rt.automated ? 'Scripted' : 'Local controls') + ' · tick ' + s.tick)
  if (r.activeIn('director'))
    put(
      'director',
      (rt.director.recorder ? '● REC · ' : '') +
        rt.view.mode +
        ' · ' +
        rt.director.sequence.frames.length +
        ' frames',
    )
}
