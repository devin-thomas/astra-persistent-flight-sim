import { cloudButton } from './cloud.ts'
import {
  FlightSession,
  FlightConfig,
  Tape,
  Playback,
  envelope,
  inline,
  unpack,
  readInline,
  MAX_CHARS,
} from '../engine/archive.ts'
import { type Runtime } from './runtime.ts'
import { type UI } from './ui.ts'
import { automatic } from '../engine/quality.ts'
import { button, el, h } from './html.ts'
import { download } from '../experiments/director.ts'
import { val } from './panels.ts'

/** IDB commit, not just request success, is the save boundary. */
async function task<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('astra.flight', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('objects', { keyPath: 'id' })
    r.onerror = () => reject(r.error)
    r.onsuccess = () => resolve(r.result)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('objects', mode),
        request = fn(tx.objectStore('objects'))
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(tx.error ?? new Error('Save interrupted'))
    })
  } finally {
    db.close()
  }
}
export function config(rt: Runtime) {
  return FlightConfig.parse({
    v: 1,
    setup: rt.flight.setup,
    mode: rt.mode,
    composition: rt.registry.snapshot(),
    pattern: rt.playground.pattern,
  })
}
export function snapshot(rt: Runtime, name: string, id = crypto.randomUUID() as string, revision = 1) {
  const f = rt.flight,
    a = f.activity
  if (rt.playback) throw new Error('Stop playback before creating a new capture.')
  return FlightSession.parse({
    v: 2,
    id,
    name,
    revision,
    savedAt: Date.now(),
    ownership: 'local',
    config: config(rt),
    settings: {
      v: 1,
      bindings: rt.input.bindings,
      touch: rt.touch,
      reduced: rt.reduced,
      quality: rt.budget.config,
    },
    state: f.state,
    replay: rt.tape.data,
    observations: rt.data,
    camera: rt.director.sequence,
    lens: rt.view.mode,
    pose: rt.view.pose,
    trackStart: Math.min(f.state.tick, rt.director.start),
    progress: f.progress,
    run: { start: a.start, visited: [...a.visited], result: a.result, index: a.index },
  })
}
export function restore(rt: Runtime, session: FlightSession, replay = false) {
  const s = FlightSession.parse(session)
  // Files never request a network mode, start audio, enter stress mode or confer control.
  rt.loading.abort()
  rt.mode = 'recorded'
  rt.registry.clear()
  rt.budget.configure(s.settings.quality.mode === 'uncapped' ? automatic : s.settings.quality)
  rt.quality = rt.budget.levels
  rt.input.bind(s.settings.bindings)
  rt.touch = s.settings.touch || matchMedia('(pointer:coarse)').matches
  rt.reduced = s.settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches
  rt.load(s.config.setup)
  const f = rt.flight
  rt.data = s.observations
  rt.stream.choose(
    'recorded',
    f.setup.world.center,
    (replay ? s.replay.terrain[0] : s.replay.terrain.at(-1))?.tiles ?? [],
  )
  rt.dirtyTerrain = true
  Object.assign(f.state, replay ? s.replay.initial : s.state)
  f.state.paused = false
  f.progress = s.progress
  if (!replay) {
    Object.assign(f.activity, {
      index: s.run.index,
      start: s.run.start,
      visited: new Set(s.run.visited),
      result: s.run.result,
    })
    if (f.activity.result)
      f.activity.title =
        'Activity complete · ' + f.activity.result.value.toFixed(2) + ' ' + f.activity.result.unit
  }
  if (!f.activity.result) f.activity.update(f.world, f.state)
  rt.tape = new Tape(f, rt.stream)
  rt.tape.data = structuredClone(s.replay)
  if (replay) rt.playback = new Playback(s.replay)
  rt.registry.restore(s.config.composition)
  rt.playground.pattern = s.config.pattern
  rt.director.sequence = s.camera
  rt.director.start = s.trackStart
  rt.view.mode = s.lens
  rt.view.pose = s.pose
  rt.menu = false
  rt.onLoad()
}
export function fromHash(rt: Runtime, hash: string) {
  const c = readInline(hash)
  rt.mode = c.mode === 'live' ? 'recorded' : c.mode
  rt.registry.clear()
  rt.load(c.setup)
  rt.registry.restore(c.composition)
  rt.playground.pattern = c.pattern
  rt.menu = false
  rt.onLoad()
}
export function guestLink(rt: Runtime) {
  return location.origin + location.pathname + inline(config(rt))
}
export const listLocal = async () =>
  ((await task('readonly', (store) => store.getAll())) as FlightSession[]).sort(
    (a, b) => b.savedAt - a.savedAt,
  )
export const getLocal = async (id: string) =>
  FlightSession.parse(await task('readonly', (store) => store.get(id)))
export const saveLocal = async (s: FlightSession) => task('readwrite', (db) => db.add(FlightSession.parse(s)))
export async function logbook(ui: UI) {
  const rt = ui.rt
  const title = rt.flight.aircraft.name + ' · ' + rt.flight.setup.world.runway.name
  ui.show(
    'log',
    'Logbook',
    `
 <label>Capture name<input id="saveName" value="${h(title)}" maxlength="72"></label>
 <div class="row">${button('save', 'Save flight', 'accent')}${button('export', 'Export JSON')}${button('share', 'Configuration link')}</div>
 <label>Import flight<input id="import" type="file" accept=".json,application/json"></label>
 <div id="shareLink"></div>
 <p>Portable links contain configuration only. Copies cannot be revoked. Imported sessions replay saved observations, never live requests. Credentials and session permissions are not included.</p>
 <details><summary>Results · ${rt.flight.progress.length}</summary>${rt.flight.progress.map((p) => '<p>' + p.activity + ' · ' + p.value.toFixed(2) + ' ' + p.unit + '</p>').join('')}</details>
 <h3>On this device</h3>
 <div id="files"></div><div id="cloud">${cloudButton()}</div>`,
  )
  el<HTMLInputElement>('import').onchange = async (e) => {
    try {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return
      if (file.size > MAX_CHARS + 256) throw new Error('File exceeds the import buffer')
      const s = await unpack(await file.text())
      const local = { ...s, id: crypto.randomUUID(), savedAt: Date.now(), revision: 1 }
      await saveLocal(local)
      await logbook(ui)
    } catch (err) {
      rt.signals.push({ kind: 'error', value: 'import' })
      ui.error(err)
    }
  }
  const files = el('files')
  try {
    const entries = await listLocal()
    files.innerHTML = entries.length
      ? entries
          .map(
            (s) =>
              '<section class="saveItem"><h3>' +
              h(s.name) +
              '</h3><p>' +
              new Date(s.savedAt).toLocaleString() +
              ' · ' +
              Math.round((s.replay.duration - s.replay.initial.tick) / 120) +
              's</p><div class="row">' +
              button('resume:' + s.id, 'Resume') +
              button('replay:' + s.id, 'Replay') +
              button('ghost:' + s.id, 'Race ghost') +
              button('file:' + s.id, 'Export') +
              button('remove:' + s.id, 'Delete') +
              '</div></section>',
          )
          .join('')
      : '<p>No saved flights yet. You can still export a capture without saving.</p>'
  } catch {
    files.textContent = 'Browser storage is unavailable. Export a file instead.'
  }
}
export async function bookAction(ui: UI, action: string) {
  const [op, id] = action.split(':'),
    rt = ui.rt
  switch (op) {
    case 'log':
      await logbook(ui)
      break
    case 'save':
      await saveLocal(snapshot(rt, val('saveName')))
      await logbook(ui)
      break
    case 'resume':
    case 'replay':
    case 'ghost': {
      const s = await getLocal(id)
      if (op === 'ghost') rt.startGhost(s)
      else restore(rt, s, op === 'replay')
      ui.fly()
      break
    }
    case 'remove': {
      const item = await getLocal(id)
      if (confirm('Delete “' + item.name + '” from this browser? Downloaded copies will stay.')) {
        await task('readwrite', (store) => store.delete(id))
        await logbook(ui)
      }
      break
    }
    case 'file':
    case 'export': {
      const s = op === 'file' ? await getLocal(id) : snapshot(rt, val('saveName'))
      download('astra-' + s.id + '.json', new Blob([await envelope(s)], { type: 'application/json' }))
      break
    }
    case 'share': {
      const link = guestLink(rt)
      el('shareLink').innerHTML =
        '<label>Copyable link · anyone with a copy can load it<textarea id="copy" readonly rows="3"></textarea></label>'
      const text = el<HTMLTextAreaElement>('copy')
      text.value = link
      text.select()
      break
    }
    default:
      return false
  }
  return true
}
