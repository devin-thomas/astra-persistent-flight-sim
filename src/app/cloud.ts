import { z } from 'zod'
import { FileList, Publication } from '../engine/share.ts'
import { FlightSession, manifestKinds, Playback, ShareManifest, Tape } from '../engine/archive.ts'
import { Ghost } from '../view/ghost.ts'
import { snapshot, restore } from './locker.ts'
import { val } from './panels.ts'
import type { UI } from './ui.ts'
import { button, el, h, select } from './html.ts'
import { rpc } from './rpc.ts'

const privateOp = (data: unknown) => rpc('library', data)
const key = (id: string) => location.origin + location.pathname + '#share=' + id
const names = {
  configuration: 'Configuration',
  world: 'World',
  route: 'Route',
  replay: 'Replay',
  ghost: 'Ghost',
  discoveries: 'Discoveries',
}
const detail = {
  configuration: 'Aircraft, world, starting position, activity, experiment settings and data mode.',
  world: 'World seed, terrain parameters, coordinates and runway.',
  route: 'Configuration and flight path, including positions and ticks.',
  ghost: 'Configuration and a timed flight path to race against.',
  replay: 'Configuration, timed flight inputs, positions, weather, terrain and camera track.',
  discoveries: 'World, discovered landmark indices and exploration scores.',
}
const signIn =
  '<h3>Private hangar</h3><p>Sign in for cloud files and paired flight. Local files never upload automatically. Use a unique password with at least 12 characters.</p>' +
  '<form id="signin"><label>Email<input type="email" id="email" autocomplete="username" maxlength="254" required></label>' +
  '<label>Password<input type="password" id="password" autocomplete="current-password" minlength="12" maxlength="128" required></label>' +
  '<div class="row"><button type="submit" class="accent">Sign in</button>' +
  button('cloud:register', 'Create account') +
  '</div></form>'
export function cloudButton() {
  return (
    '<h3>Private hangar</h3><p>Optional sign-in for cloud saves, revocable shares and paired flight.</p>' +
    button('cloud:load', 'Open private hangar')
  )
}
const display = (id: string) =>
  '<label>Anyone with this link can open a copy<textarea readonly rows="2">' +
  h(key(id)) +
  '</textarea></label>'
export async function renderCloud(ui: UI) {
  const host = el('cloud')
  if (!host) return
  host.innerHTML = '<p role="status">Checking cloud connection…</p>'
  try {
    const me = z.strictObject({ signedIn: z.boolean(), local: z.boolean() }).parse(await rpc('me', {}))
    if (!host.isConnected) return
    const local = me.local
      ? '<p>Loopback service. These accounts and files stay on this test server.</p>'
      : ''
    if (!me.signedIn) {
      host.innerHTML = local + signIn
      el<HTMLFormElement>('signin').onsubmit = (e) => {
        e.preventDefault()
        ui.do('cloud:login')
      }
      return
    }
    const list = FileList.parse(await privateOp({ action: 'list' }))
    if (!host.isConnected) return
    host.innerHTML =
      local +
      '<h3>Private hangar</h3><p>Upload saves the current flight, its replay, controls and presentation settings. Only you can open it until you publish a separate snapshot.</p><div class="row">' +
      button('cloud:create', 'Upload as new', 'accent') +
      button('cloud:load', 'Refresh list') +
      button('cloud:logout', 'Sign out') +
      '</div>' +
      list.objects
        .map((x) => {
          const ref = x.id + ':' + x.revision
          return (
            '<section class="saveItem"><h3>' +
            h(x.title) +
            '</h3><p>Revision ' +
            x.revision +
            ' · ' +
            new Date(x.updated).toLocaleString() +
            '</p>' +
            '<div class="row">' +
            button('cloud:read:' + ref, 'Resume cloud flight') +
            button('cloud:update:' + ref, 'Replace with current') +
            button('cloud:delete:' + ref, 'Delete cloud file') +
            '</div>' +
            '<details><summary>Share a snapshot</summary><p>Only published copies are public. Revocation or deleting the original stops new downloads, not copies already saved.</p>' +
            select('kind_' + x.id, 'Content', names, 'configuration') +
            button('cloud:publish:' + ref, 'Publish snapshot') +
            '</details>' +
            list.shares
              .filter((y) => y.object_id === x.id)
              .map(
                (y) =>
                  '<p>' +
                  names[y.kind] +
                  ' · rev ' +
                  y.revision +
                  '</p>' +
                  display(y.id) +
                  button('cloud:revoke:' + y.id, 'Revoke link'),
              )
              .join('') +
            '</section>'
          )
        })
        .join('')
  } catch (e) {
    host.innerHTML =
      '<p>' +
      h(e instanceof Error ? e.message : 'Connection unavailable.') +
      '</p>' +
      button('cloud:load', 'Retry connection')
  }
}
export async function cloudAction(ui: UI, action: string) {
  if (!action.startsWith('cloud:')) return false
  const [, op, id, version] = action.split(':'),
    revision = Number(version)
  const rt = ui.rt
  if (op === 'register' || op === 'login') {
    const form = el<HTMLFormElement>('signin')
    if (!form.reportValidity()) return true
    const email = val('email'),
      password = val('password')
    el<HTMLInputElement>('password').value = ''
    await rpc('auth', { action: op, email, password })
  } else if (op === 'logout') {
    await rpc('auth', { action: 'logout' })
  } else if (op === 'read') {
    const item = z.object({ data: FlightSession }).parse(await privateOp({ action: 'read', id }))
    restore(rt, item.data)
    ui.fly()
    return true
  } else if (op === 'create' || op === 'update') {
    if (
      op === 'update' &&
      !confirm(
        'Replace cloud revision ' + revision + ' with this flight? Existing published copies stay unchanged.',
      )
    )
      return true
    await privateOp({
      action: op,
      data: snapshot(rt, val('saveName')),
      ...(op === 'update' ? { id, revision } : {}),
    })
  } else if (op === 'publish') {
    const kind = manifestKinds.parse(val('kind_' + id))
    if (!confirm('Publish this ' + kind + ' for anyone with the link? ' + detail[kind])) return true
    ShareManifest.parse(await privateOp({ action: 'publish', id, revision, kind, confirm: true }))
  } else if (op === 'revoke' || op === 'delete') {
    if (
      !confirm(
        op === 'delete'
          ? 'Delete the cloud file and revoke all of its links? This cannot be undone.'
          : 'Revoke this link? Saved copies will remain.',
      )
    )
      return true
    await privateOp({ action: op, id, confirm: true, ...(op === 'delete' ? { revision } : {}) })
  }
  el('error').hidden = true
  await renderCloud(ui)
  return true
}
export async function openShare(ui: UI, id: string) {
  const rt = ui.rt
  try {
    const { content: c } = Publication.parse(await rpc('share&id=' + z.uuid().parse(id)))
    if (!rt.menu || rt.modal) {
      rt.notice('Open the link again from the hangar to inspect this share.')
      return
    }
    const world = 'world' in c ? c.world : c.config.setup.world
    const extra =
      c.kind === 'discoveries'
        ? '<p>' + c.visited.length + ' sites · ' + c.results.length + ' completed exploration flights</p>'
        : c.kind === 'route' || c.kind === 'ghost'
          ? '<p>' + c.path.length + ' recorded positions</p>'
          : ''
    ui.show(
      'published',
      names[c.kind] + ' · shared flight',
      '<p>' +
        h(world.runway.name) +
        ' · seed ' +
        world.seed +
        '</p><p>' +
        detail[c.kind] +
        '</p>' +
        extra +
        button('openShare', 'Open ' + c.kind, 'accent') +
        button('close', 'Stay in hangar'),
    )
    el('content').querySelector<HTMLButtonElement>('[data-action=openShare]')!.onclick = () => {
      try {
        rt.mode = 'recorded'
        rt.registry.clear()
        if ('config' in c) {
          rt.load(c.config.setup)
          rt.registry.restore(c.config.composition)
          rt.playground.pattern = c.config.pattern
        } else
          rt.load({
            world,
            aircraft: rt.flight.aircraft,
            start: 'air',
            activity: c.kind === 'discoveries' ? 'explore' : 'free',
          })
        if (c.kind === 'ghost' || c.kind === 'route') rt.ghost = new Ghost(c.path, c.kind === 'ghost')
        if (c.kind === 'discoveries') {
          rt.flight.activity.visited = new Set(c.visited)
          rt.flight.activity.update(rt.flight.world, rt.flight.state)
        }
        if (c.kind === 'replay') {
          rt.data = c.observations
          rt.stream.choose('recorded', world.center, c.replay.terrain[0]?.tiles ?? [])
          rt.dirtyTerrain = true
          Object.assign(rt.flight.state, c.replay.initial)
          rt.playback = new Playback(c.replay)
          rt.tape = new Tape(rt.flight, rt.stream)
          rt.tape.data = structuredClone(c.replay)
          rt.director.sequence = c.camera
          rt.director.start = c.trackStart
        }
        history.replaceState(null, '', location.pathname + location.search)
        ui.fly()
      } catch (e) {
        ui.error(e)
      }
    }
  } catch (e) {
    ui.show(
      'published',
      'Shared flight unavailable',
      '<p>' +
        h(e instanceof Error ? e.message : 'This link may have been revoked.') +
        '</p>' +
        button('close', 'Fly locally'),
    )
  }
}
