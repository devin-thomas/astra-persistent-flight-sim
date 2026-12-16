import { Companion } from './companion.ts'
import { Connection } from './connection.ts'
import { networkPanel, networkAction } from './network.ts'
import { Pilot } from './agent.ts'
import { cloudAction } from './cloud.ts'
import { bookAction } from './locker.ts'
import { gallery, atlasList, studioAction, instruments } from './studio.ts'
import { qualityForm, changeQuality } from './quality.ts'
import { dataPanel, destination, loadCoordinates, updateSources } from './data.ts'
import { ZodError } from 'zod'
import { button, el, h, shell } from './html.ts'
import {
  help,
  mapPanel,
  prepareMap,
  lab,
  settings,
  readCraft,
  readSettings,
  tick,
  num,
  val,
  gotoAirport,
} from './panels.ts'
import { worldAt, airportNames } from '../providers/airports.ts'
import { type Runtime } from './runtime.ts'
import { updateHUD } from './hud.ts'
import { gestures } from './pointer.ts'
import { modes } from '../view/scene.ts'
import { fleet, type Archetype } from '../engine/aircraft.ts'
import { defaults } from '../engine/input.ts'
import { sound, dream, titles } from '../engine/world.ts'
import type { ActivityId } from '../engine/activity.ts'

export class UI {
  rt: Runtime
  pilot: Pilot
  companion: Companion
  network: Connection
  panel: HTMLDialogElement
  timeout = 0
  constructor(rt: Runtime) {
    this.rt = rt
    this.pilot = new Pilot(this)
    this.companion = new Companion(rt)
    this.network = new Connection(this)
    this.network.redraw = () => networkPanel(this)
    el('root').innerHTML = shell
    const panel = (this.panel = el<HTMLDialogElement>('panel'))
    panel.addEventListener('cancel', (e) => {
      e.preventDefault()
      this.close()
    })
    panel.addEventListener('click', (e) => {
      if (e.target === panel) this.close()
    })
    document.addEventListener('click', (e) => {
      const btn = (e.target as Element).closest<HTMLElement>('[data-action]')
      if (!btn) return
      if (e instanceof MouseEvent && e.detail > 0) btn.blur()
      this.do(btn.dataset.action!)
    })
    document.addEventListener('input', (e) => {
      const t = e.target
      if (t instanceof HTMLInputElement && t.type === 'range') {
        if (t.id.startsWith('value_')) {
          const current = rt.registry.snapshot().find((c) => c.id === t.id.slice(6))
          if (current) rt.registry.set(current.id, Number(t.value))
        }
        const output = t.parentElement?.querySelector('output')
        if (output) output.textContent = t.value
      }
    })
    panel.addEventListener('keydown', (e) => {
      if (
        e.target instanceof HTMLInputElement &&
        e.target.classList.contains('key') &&
        e.code !== 'Tab' &&
        e.code !== 'Escape'
      ) {
        e.preventDefault()
        e.target.value = e.code
      }
    })
    el('deck').addEventListener('change', (e) => {
      const id = (e.target as HTMLElement).id
      const prev = rt.flight.setup
      const world =
        id !== 'world'
          ? prev.world
          : val('world') === 'sound'
            ? sound
            : val('world') === 'earth'
              ? worldAt('KSAT')
              : dream
      const aircraft = id === 'aircraft' ? fleet[val('aircraft') as Archetype] : prev.aircraft
      rt.load({
        aircraft,
        world,
        start: val('start') as 'air' | 'runway',
        activity: val('activity') as ActivityId,
      })
    })
    el('radar').onclick = () => this.do('map')
    rt.notice = (text: string) => {
      window.clearTimeout(this.timeout)
      const target = rt.menu ? el('root') : el('objective')
      target.append(el('notice'))
      el('notice').hidden = false
      el('notice').textContent = text
      this.timeout = window.setTimeout(() => (el('notice').hidden = true), 3000)
    }
    rt.onUpdate = () => {
      updateHUD(rt, this.pilot.script === 'wet' && rt.automated)
      instruments(rt)
      const c = el('companionState')
      if (c) c.textContent = this.companion.status
    }
    rt.onLoad = () => this.sync()
    rt.onData = () => {
      if (rt.activePanel === 'sources') this.do('sources')
    }
    gestures(rt, (action) => this.do(action))
    document.addEventListener('keydown', (e) => {
      if (e.shiftKey && e.code === 'Escape') {
        e.preventDefault()
        this.do('safe')
      }
    })
  }
  sync() {
    const rt = this.rt,
      f = rt.flight,
      { world: w, aircraft: a } = f.setup
    document.body.classList.toggle('touch-on', rt.touch)
    el('hud').hidden = rt.menu
    el('deck').hidden = !rt.menu
    el('title').textContent =
      w.kind === 'earth'
        ? (airportNames[w.runway.name.slice(0, 4)]?.split(' / ')[0] ?? 'Earth')
        : titles[w.kind]
    el('eyebrow').textContent =
      w.kind === 'earth'
        ? '03 · Earth  /  ' + w.runway.name
        : w.kind === 'sound'
          ? '01 · Pacific archipelago'
          : '02 · Dreamspace  /  ' + w.seed
    el('deckSpec').textContent = a.name + '   /   ' + rt.g.backend.toUpperCase()
    for (const [name, value] of Object.entries({
      world: w.kind,
      aircraft: a.id,
      start: f.setup.start,
      activity: f.setup.activity,
    })) {
      el<HTMLSelectElement>(name).value = value
    }
    updateHUD(rt, this.pilot.script === 'wet' && rt.automated)
    instruments(rt)
    rt.draw()
  }
  show(id: string, title: string, contents: string) {
    this.parkReadouts()
    this.rt.activePanel = id
    this.rt.modal = true
    this.rt.input.clear()
    el('panelHeading').textContent = title
    el('content').innerHTML = contents
    el('error').hidden = true
    if (!this.panel.open) this.panel.showModal()
    this.panel.scrollTop = 0
  }
  close() {
    this.parkReadouts()
    this.panel.close()
    this.rt.modal = false
    this.rt.activePanel = ''
    this.rt.previous = 0
  }
  parkReadouts() {
    const readouts = el('instruments')
    if (this.panel.contains(readouts)) el('hud').after(readouts)
  }
  fly() {
    this.close()
    this.rt.menu = false
    this.rt.input.clear()
    this.rt.flight.state.paused = false
    ;(document.activeElement as HTMLElement)?.blur()
    this.sync()
  }
  error(e: unknown) {
    const text =
      e instanceof ZodError
        ? e.issues.map((i) => i.path.join('.') + ': ' + i.message).join(' · ')
        : e instanceof Error
          ? e.message
          : 'Could not complete that action'
    if (this.panel.open) {
      el('error').hidden = false
      el('error').textContent = text
    } else this.rt.notice(text)
  }
  do(action: string) {
    void this.act(action).catch((e) => this.error(e))
  }
  async act(action: string) {
    const rt = this.rt,
      f = rt.flight
    if (await networkAction(this, action)) return
    if (action.startsWith('agent:')) {
      const mode = action.split(':')[1]
      if (mode === 'stop') {
        this.pilot.stop()
        this.fly()
      } else if (mode === 'hop' || mode === 'bank') this.pilot.begin(mode)
      else if (mode === 'wet' && rt.menu && !rt.connected && !rt.playback && rt.activePanel === 'shows')
        this.pilot.begin(mode)
      return
    }
    if (
      (await cloudAction(this, action)) ||
      (await studioAction(this, action)) ||
      (await bookAction(this, action))
    )
      return
    switch (action) {
      case 'launch':
        rt.apply({ type: 'reset' })
        this.fly()
        break
      case 'home':
        this.close()
        rt.menu = true
        rt.input.clear()
        this.sync()
        break
      case 'pause':
        rt.apply({ type: 'pause', value: !f.state.paused })
        this.close()
        break
      case 'reset':
      case 'recover':
        rt.apply({ type: action })
        this.fly()
        break
      case 'close':
        this.close()
        break
      case 'camera':
        rt.camera(modes[(modes.indexOf(rt.view.mode) + 1) % modes.length])
        break
      case 'menu':
        this.show(
          action,
          'Flight menu',
          '<div class="row">' +
            button('close', 'Return to flight', 'accent') +
            button('reset', 'Restart') +
            button('home', 'Hangar') +
            '</div><div class="row">' +
            button('shows', 'Showcases') +
            button('flight', 'Experiments') +
            (rt.registry.active.size ? button('readouts', 'Active readouts') : '') +
            button('lab', 'Lab') +
            button('map', 'Map') +
            button('log', 'Logbook') +
            button('sources', 'Data') +
            button('settings', 'Controls & graphics') +
            button('help', 'Help') +
            '</div><p>' +
            h(f.aircraft.name) +
            ' / ' +
            h(f.setup.world.runway.name) +
            '</p>',
        )
        break
      case 'readouts':
        this.show(
          action,
          'Active readouts',
          rt.registry.active.size ? '<div id="readoutSlot"></div>' : '<p>No experiments are active.</p>',
        )
        if (rt.registry.active.size) {
          el('readoutSlot').append(el('instruments'))
          instruments(rt)
        }
        break
      case 'sources':
        this.show(action, 'Data & attribution', dataPanel(rt))
        break
      case 'applyData':
        updateSources(rt)
        this.do('sources')
        break
      case 'coordinates':
        loadCoordinates(rt)
        this.fly()
        break
      case 'map':
        this.show(action, 'Flight map', mapPanel(rt) + destination(rt))
        prepareMap(rt)
        el('atlasMap').innerHTML = atlasList(rt)
        break
      case 'gotoAirport':
        gotoAirport(rt)
        this.fly()
        break
      case 'help':
        this.show(action, 'How to fly', help(rt))
        break
      case 'settings':
        this.show(action, 'Controls & graphics', settings(rt))
        qualityForm(rt)
        break
      case 'safe':
        rt.safe()
        this.close()
        this.sync()
        break
      case 'resetBindings':
        rt.input.bind(defaults)
        this.do('settings')
        break
      case 'saveSettings':
        readSettings(rt)
        changeQuality(rt)
        this.close()
        this.sync()
        break
      case 'lab':
        this.show(action, 'Flight lab', button('sources', 'Data & attribution') + lab(rt))
        el('labs').innerHTML = gallery(rt, 'lab')
        break
      case 'saveLab': {
        const w = tick('useDream') ? dream : f.setup.world
        rt.load({
          ...f.setup,
          departure: undefined,
          aircraft: readCraft(rt),
          world: { ...w, seed: num('seed'), relief: num('relief'), structures: num('structures') },
        })
        this.fly()
        break
      }
    }
  }
}
