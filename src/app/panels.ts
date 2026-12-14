import { preference, setPreference } from './signals.ts'
import type { Runtime } from './runtime.ts'
import { h, button, input, range, select, el } from './html.ts'
import { actions, defaults, Bindings } from '../engine/input.ts'
import { AircraftDefinition } from '../engine/aircraft.ts'
import { worldAt, airportNames } from '../providers/airports.ts'
import { drawMap } from './map.ts'

const check = (id: string, label: string, value: boolean) =>
  '<label><input id="' + id + '" type="checkbox" ' + (value ? 'checked' : '') + '>' + h(label) + '</label>'
export const val = (id: string) => el<HTMLInputElement>(id).value
export const num = (id: string) => Number(val(id))
export const tick = (id: string) => el<HTMLInputElement>(id).checked
export function settings(rt: Runtime) {
  const b = rt.input.bindings,
    d = rt.quality
  const axis = Object.entries(b.axes)
    .map(
      ([key, a]) =>
        '<h3>' +
        h(key) +
        '</h3><div class="pair">' +
        input(key + 'dev', 'Controller', a.device, 0, 15, 1) +
        input(key + 'idx', 'Axis (-1 = off)', a.index, -1, 63, 1) +
        '</div>' +
        check(key + 'inv', 'Invert', a.invert),
    )
    .join('')
  return `
 <p id="metrics">${rt.g.backend.toUpperCase()} · ${rt.g.canvas.width} × ${rt.g.canvas.height} · ${rt.frameMs.toFixed(1)} ms/frame<br>${d.trees} tree slots · ${d.resolution}² terrain · ${d.clouds} clouds</p>
 <div id="qualityControls"></div>
 ${check('reduced', 'Reduce motion', rt.reduced)}
 ${check('touchOn', 'Touch controls', rt.touch)}
 ${check('guidanceOn', 'Show course markers and offscreen arrows', rt.guidance)}
 ${check('lockOn', 'Level the chase horizon and look along my track', rt.stabilized)}
 ${check('assistOn', 'Level wings and stabilize pitch', rt.flight.state.controls.assist)}
 <details><summary>Keyboard & mouse</summary><p>Focus a field, then press the key. Use a distinct key per action. Menu shortcuts remain available through the icons.</p>
 <div class="pair">${actions.map((k) => '<label>' + k + '<input readonly class="key" id="key_' + k + '" value="' + h(b.keys[k]) + '"></label>').join('')}</div>
 ${range('gain', 'Drag sensitivity', b.mouseSensitivity, 0.2, 3, 0.05)}</details>
 <details><summary>Gamepad, flight stick & throttle</summary>
 <p>Press a button to expose a controller. Use its browser index and zero-based axis numbers. Keep the throttle axis off for gamepad triggers. A disconnected device releases steering and keeps the last power setting.</p>
 <p id="devices"></p>
 ${range('dead', 'Dead zone', b.deadzone, 0, 0.75, 0.01)}
 ${axis}
 ${input('brakeButton', 'Brake button on controller 0', b.brakeButton, -1, 63, 1)}
 ${input('upButton', 'Power up on controller 0', b.throttleUp, -1, 63, 1)}
 ${input('downButton', 'Power down on controller 0', b.throttleDown, -1, 63, 1)}
 </details>
 <details><summary>Privacy</summary>${check('counts', 'Share aggregate operation counts', preference())}
 <p>Counts include visits, finished activities, rendering mode, errors and room connection status. No coordinates, input history or device identity. We honor Global Privacy Control and Do Not Track. Data totals cover the last 14 days. Standard provider and hosting logs are separate.</p></details>
 <div class="row">${button('saveSettings', 'Apply settings', 'accent')}${button('resetBindings', 'Restore bindings')}</div>
 `
}
export function readSettings(rt: Runtime) {
  const b = structuredClone(defaults)
  for (const k of actions) b.keys[k] = val('key_' + k)
  for (const [k, v] of Object.entries(b.axes)) {
    v.device = num(k + 'dev')
    v.index = num(k + 'idx')
    v.invert = tick(k + 'inv')
  }
  b.mouseSensitivity = num('gain')
  b.deadzone = num('dead')
  b.brakeButton = num('brakeButton')
  b.throttleUp = num('upButton')
  b.throttleDown = num('downButton')
  setPreference(tick('counts'))
  rt.input.bind(Bindings.parse(b))
  rt.touch = tick('touchOn')
  rt.guidance = tick('guidanceOn')
  rt.stabilized = tick('lockOn')
  rt.reduced = tick('reduced')
  rt.apply({ type: 'controls', value: { assist: tick('assistOn') } })
}
export function lab(rt: Runtime) {
  const {
    aircraft: a,
    setup: { world: w },
  } = rt.flight
  return `
 <div id="labs"></div>
 <details open><summary>Airframe · ${h(a.name)}</summary>
 <p>Change the handling, then load the configuration to start a new flight. Cruise speed must sustain lift at the chosen mass.</p>
 <div class="pair">
 <label>Name<input id="customName" value="${h(a.name)}" maxlength="36"></label>
 <label>Paint<input type="color" id="paint" value="${a.accent}"></label>
 ${input('mass', 'Mass · kg', a.mass, 220, 17000)}
 ${input('area', 'Wing · m²', a.area, 7, 120)}
 ${input('thrust', 'Thrust · N', a.thrust, 500, 98000)}
 ${input('cruise', 'Cruise · m/s', a.cruise, 22, 260)}
 ${range('drag', 'Drag', a.drag, 0.012, 0.09, 0.001)}
 ${range('rollRate', 'Roll · rad/s', a.rollRate, 0.45, 4)}
 ${range('pitchRate', 'Pitch · rad/s', a.pitchRate, 0.25, 1.75)}
 ${range('stallAngle', 'Stall · degrees', a.stallAngle, 9, 28, 1)}
 ${range('liftSlope', 'Lift slope', a.liftSlope, 2, 7)}
 ${range('maxLift', 'Peak lift', a.maxLift, 1, 2.7)}
 </div></details>
 <details><summary>Dreamspace terrain</summary>
 ${input('seed', 'Seed', w.seed, 0, 4294967295, 1)}
 ${range('relief', 'Relief', w.relief, 0.3, 2.4)}
 ${range('structures', 'Structures', w.structures, 0, 240, 1)}
 ${check('useDream', 'Switch to Lucid Reach', w.kind === 'dream')}</details>
 ${button('saveLab', 'Load configuration', 'accent')}
 `
}
export function readCraft(rt: Runtime) {
  return AircraftDefinition.parse({
    ...rt.flight.aircraft,
    name: val('customName'),
    accent: val('paint'),
    mass: num('mass'),
    area: num('area'),
    thrust: num('thrust'),
    cruise: num('cruise'),
    drag: num('drag'),
    rollRate: num('rollRate'),
    pitchRate: num('pitchRate'),
    stallAngle: num('stallAngle'),
    liftSlope: num('liftSlope'),
    maxLift: num('maxLift'),
  })
}
export function help(rt: Runtime) {
  const keys = rt.input.bindings.keys
  const key = (k: keyof typeof keys) =>
    '<kbd>' + h(keys[k].replace(/^Key/, '').replace('Arrow', '')) + '</kbd>'
  return `<p>Drag the sky or the touch stick. Pull down to climb, push up to descend. Release to level out with assist on.</p>
 <p>${key('pull')} / ${key('push')} Pitch &nbsp; ${key('left')} / ${key('right')} Bank<br><br>
 ${key('power')} / ${key('idle')} Power &nbsp; ${key('rudderLeft')} / ${key('rudderRight')} Yaw<br><br>
 ${key('brake')} Brake &nbsp; ${key('trimDown')} / ${key('trimUp')} Trim</p>
 <p><kbd>C</kbd> Camera · <kbd>M</kbd> Map · <kbd>P</kbd> Pause · <kbd>R</kbd> Reset · <kbd>Esc</kbd> Menu. In orbit, drag to look around and scroll to zoom.</p>
 <h3>From the runway</h3><p>Bring power up to full. Hold a gentle pull until the wheels leave the ground, then release. At low speed, lower the nose and add power to recover.</p>
 <h3>Landing</h3><p>Align with the runway on the map. Reduce throttle, descend gradually, then level out just above the surface. Brake after touchdown. A steep sink or bank causes a crash.</p>
 <p>Simulation for play only. Do not use for training or navigation.</p>
 ${button('settings', 'Change controls')}`
}
export function mapPanel(rt: Runtime) {
  const w = rt.flight.world,
    s = rt.flight.state,
    g = w.geo(s.x, s.z)
  return `<canvas id="map" width="640" height="640" aria-label="Area map"></canvas>
 <p>${h(w.config.runway.name)} · ${w.config.runway.length} m · heading ${w.config.runway.bearing}°<br>${w.config.kind === 'earth' ? g.lat.toFixed(4) + '°, ' + g.lon.toFixed(4) + '° · Illustrative buildings and roads' : 'Local coordinates · ' + Math.round(s.x) + ' E / ' + Math.round(-s.z) + ' N'}</p>
 ${select('airport', 'Earth · airport', airportNames, 'KSAT')}
 ${button('gotoAirport', 'Fly this approach', 'accent')}
 <div id="atlasMap"></div>`
}
export function prepareMap(rt: Runtime) {
  drawMap(el<HTMLCanvasElement>('map'), rt.flight, true)
}
export function gotoAirport(rt: Runtime) {
  rt.load({ ...rt.flight.setup, world: worldAt(val('airport')), departure: undefined, start: 'air' })
}
