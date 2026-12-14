import { el, h, select, input, button } from './html.ts'
import { num, val } from './panels.ts'
import type { Runtime } from './runtime.ts'
import { Geo, sound } from '../engine/world.ts'
import { Mode, type Observation } from '../providers/contracts.ts'
import { terrainRights } from '../providers/rights.ts'

function label(o: Observation, kind: keyof Observation['history']) {
  const row = o.history[kind]
  const date = (n: number | null) => (n === null ? 'not provided' : new Date(n).toISOString())
  return (
    '<p><b>' +
    h(kind) +
    ' · ' +
    row.mode +
    ' / ' +
    row.freshness +
    '</b><br>' +
    h(row.attribution) +
    '<br>Observed ' +
    date(row.observed) +
    ' · retrieved ' +
    date(row.retrieved) +
    (row.error ? '<br>' + h(row.error) + ' · using recorded fallback' : '') +
    '</p>'
  )
}
export function dataPanel(rt: Runtime) {
  const w = rt.flight.world,
    s = rt.flight.state,
    o = rt.data
  return (
    select(
      'sourceMode',
      'Public observations',
      {
        recorded: 'Recorded · 13 Dec 2026',
        synthetic: 'Synthetic · use world seed',
        live: 'Live · public feeds',
      },
      rt.mode,
    ) +
    '<p>Live requests the selected airport’s observations and nearby articles, global earthquake data, and visible terrain tiles on Earth. Other worlds use San Antonio for the airport feeds. Recorded weather and articles are from San Antonio. Nothing external is needed to fly.</p>' +
    button('applyData', rt.fetching ? 'Refresh observations' : 'Use this mode', 'accent') +
    label(o, 'weather') +
    label(o, 'atlas') +
    label(o, 'quakes') +
    '<p>Airfields: OurAirports, public domain, December 13, 2026. Runway surroundings and structures are stylized. ' +
    (w.config.kind === 'earth'
      ? h(rt.stream.status(s.x, s.z)) +
        ' · Buildings, roads and game landmarks are illustrative, not surveyed.'
      : 'Synthetic landscape') +
    '.</p>' +
    '<details><summary>Sources & terrain attribution</summary><p><a href="/licenses.txt" target="_blank" rel="noopener noreferrer">Runtime license notices</a></p><p>Elevation: Mapzen Terrarium via AWS Open Data. ' +
    h(terrainRights) +
    '</p><p>Article titles and locations adapted from Wikipedia, <a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="noopener noreferrer" target="_blank">CC BY-SA 4.0</a>. Map and historical observations are for play, never navigation.</p></details>'
  )
}
export function destination(rt: Runtime) {
  const { lat, lon } = rt.flight.world.config.center
  return (
    '<details><summary>Fly anywhere on Earth</summary><p>Set a latitude and longitude. A virtual strip anchors the local approach, not a real airport.</p><div class="pair">' +
    input('destLat', 'Latitude', lat, -90, 90) +
    input('destLon', 'Longitude', lon, -180, 180) +
    '</div>' +
    button('coordinates', 'Explore coordinates') +
    '</details>' +
    button('sources', 'Data & attribution')
  )
}
export function loadCoordinates(rt: Runtime) {
  const center = Geo.parse({ lat: num('destLat'), lon: num('destLon') })
  rt.load({
    ...rt.flight.setup,
    start: 'air',
    departure: undefined,
    world: {
      ...sound,
      kind: 'earth',
      center,
      elevation: 10,
      runway: { ...sound.runway, name: 'Virtual strip' },
    },
  })
}
export function updateSources(rt: Runtime) {
  rt.setMode(Mode.parse(val('sourceMode')))
}
