import { choices } from '../engine/activity.ts'
import { fleet } from '../engine/aircraft.ts'
export const h = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const options = (items: Record<string, string>, value: string | number) =>
  Object.entries(items)
    .map(
      ([k, label]) =>
        '<option value="' +
        h(k) +
        '" ' +
        (String(value) === k ? 'selected' : '') +
        '>' +
        h(label) +
        '</option>',
    )
    .join('')
export const select = (id: string, label: string, items: Record<string, string>, value: string | number) =>
  '<label>' + h(label) + '<select id="' + id + '">' + options(items, value) + '</select></label>'
export const input = (
  id: string,
  label: string,
  value: number,
  min: number,
  max: number,
  step: number | string = 'any',
) =>
  '<label>' +
  h(label) +
  '<input id="' +
  id +
  '" type="number" value="' +
  value +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" required></label>'
export const range = (id: string, label: string, value: number, min: number, max: number, step = 0.01) =>
  '<label>' +
  h(label) +
  ' <output>' +
  value +
  '</output><input id="' +
  id +
  '" type="range" value="' +
  value +
  '" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '"></label>'
export const button = (action: string, title: string, style = '') =>
  '<button type="button" data-action="' + action + '" class="' + style + '">' + h(title) + '</button>'
export const craftOptions = Object.fromEntries(Object.values(fleet).map((a) => [a.id, a.name]))
export const icons = {
  menu: 'M3 6h18M3 12h18M3 18h18',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16M15 5v16',
  settings: 'M3 7h5m5 0h8M3 17h11m5 0h2M8 4h5v6H8zM14 14h5v6h-5z',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  pause: 'M7 4v16M17 4v16',
  close: 'M5 5l14 14M5 19 19 5',
  lab: 'M8 3h8m-6 0v7L3 20h18l-7-10V3M7 14h10',
  help: 'M9 9a3 3 0 1 1 5 2l-2 2v1M12 18v.25M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  home: 'M2 12 12 3l10 9m-17-3v12h14V9',
}
export const icon = (i: keyof typeof icons) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  icons[i] +
  '"/></svg>'
export const glyph = (i: keyof typeof icons, title: string, action: string = i) =>
  '<button class="glyph" aria-label="' +
  title +
  '" title="' +
  title +
  '" data-action="' +
  action +
  '">' +
  icon(i) +
  '</button>'
export const brand =
  '<div class="brand"><svg viewBox="0 0 48 38" aria-hidden="true"><path fill="currentColor" d="M0 35 24 1 48 35 24 23z"/><path fill="#c8ff9a" d="m18 35 6-8 6 8z"/></svg>ASTRA</div>'
export const shell = `
<main>
 <div id="deck">
  <header>${brand}<nav>${button('shows', 'Showcases')}${button('lab', 'Lab')}${button('log', 'Logbook')}${glyph('settings', 'Controls & graphics')}</nav></header>
  <section class="dispatch">
   <p class="caption" id="eyebrow"></p>
   <h1 id="title"></h1>
   <div class="selection">
    ${select('world', 'World', { sound: 'Cobalt Sound', earth: 'Earth', dream: 'Lucid Reach' }, 'sound')}
    ${select('aircraft', 'Aircraft', craftOptions, 'prop')}
    ${select('activity', 'Activity', choices, 'free')}
    ${select('start', 'Start', { air: 'In the air', runway: 'On runway' }, 'air')}
   </div>
   <button class="launch" data-action="launch">Fly now ${icon('arrow')}</button>
   ${button('map', 'Choose airfield', 'small-link')}
  </section>
  <footer><span>Flight laboratory</span><span id="deckSpec"></span><button data-action="help">Flight controls &nbsp; ?</button></footer>
 </div>
 <div id="hud" hidden>
  <header><nav class="flight-primary" aria-label="Flight controls">${glyph('menu', 'Flight menu')}${glyph('pause', 'Pause or resume')}${glyph('camera', 'Next camera')}${glyph('map', 'View map')}</nav>
   <div class="heading"><small>HDG</small> <b id="heading"></b></div>
   <nav class="flight-tools" aria-label="Flight tools">${glyph('lab', 'Lab')}${glyph('help', 'Help')}${glyph('settings', 'Controls & graphics')}</nav>
   <nav class="flight-touch-tools" aria-label="Camera and map">${glyph('camera', 'Next camera')}${glyph('map', 'View map')}</nav>
  </header>
  <section id="objective"><span id="goal"></span><small id="status"></small></section>
  <div id="ringCue" aria-hidden="true" hidden>▲</div>
  <div id="reticle"><i></i><b></b><i></i></div>
  <div id="cockpitDial" hidden></div>
  <div id="instrument"><div><small>Knots</small><strong id="speed"></strong></div><div><small>AGL ft</small><strong id="height"></strong></div><div><small>V/S fpm</small><strong id="climb"></strong></div><div><small>Pwr %</small><strong id="power"></strong></div></div>
  <canvas id="radar" width="340" height="340" aria-label="Local map"></canvas>
  <div class="touch" id="touch"><div id="stick" aria-label="Touch steering"><span></span></div><div class="touch-power"><button id="brake">Brake</button><label>Power<input aria-label="Power" id="throttle" type="range" min="0" max="100"></label></div></div>
  <div id="assist"></div>
  <div id="alert" hidden><h2 id="alertTitle"></h2><div id="alertButtons"></div></div>
 </div>
 <aside id="instruments" hidden></aside>
 <div id="notice" role="status" hidden></div>
 <dialog id="panel" aria-labelledby="panelHeading"><header><h2 id="panelHeading"></h2>${glyph('close', 'Close panel')}</header><section id="content"></section><p id="error" role="alert" hidden></p></dialog>
</main>`
