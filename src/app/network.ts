import { z } from 'zod'
import { Roles, roleInfo } from '../engine/session.ts'
import { clamp } from '../engine/random.ts'
import { button, h, el, select } from './html.ts'
import { val, tick } from './panels.ts'
import { openStudio } from './studio.ts'
import { splitPanel } from './companion.ts'
import type { UI } from './ui.ts'
import { logbook } from './locker.ts'
import { renderCloud } from './cloud.ts'
import { rpc } from './rpc.ts'

export function networkPanel(ui: UI) {
  const rt = ui.rt,
    s = ui.network.fresh,
    slot = el('extension')
  if (!slot || !['studio:skies', 'studio:split', 'studio:pilot'].includes(rt.activePanel)) return
  const local = rt.activePanel === 'studio:split' && !s ? splitPanel(ui.companion) : ''
  if (!s) {
    slot.innerHTML =
      local +
      '<h3>Shared Skies</h3><p>Pair separate browsers with a signed-in account on each. The host shares the selected setup, not private saves. The room starts a new flight on recorded data. Joining starts read-only. No microphone or camera.</p>' +
      '<label>Call sign · visible in room<input id="alias" value="Pilot" maxlength="20" autocomplete="off"></label>' +
      '<div class="row">' +
      button('net:auth', 'Sign in or register') +
      button('net:create', 'Host room', 'accent') +
      '</div>' +
      '<label>Room code<input id="roomCode" placeholder="Paste a host’s code" maxlength="36" autocomplete="off"></label>' +
      button('net:join', 'Join as spectator') +
      '<p>Room codes pair signed-in browsers. Do not post a private code publicly. Accounts and room service are optional for solo flight.</p>'
    return
  }
  const own = s.host === s.me,
    me = s.members.find((x) => x.id === s.me)!,
    craft = s.aircraft.find((a) => a.id === s.grant.craft)!
  const peers = s.members
    .map(
      (p) =>
        '<p>' +
        h(p.alias) +
        ' · ' +
        p.id.slice(0, 6) +
        ' · ' +
        h(p.role) +
        (p.id === s.me ? ' · you' : '') +
        (p.online ? '' : ' · disconnected') +
        '</p>',
    )
    .join('')
  const pilots = Object.fromEntries(
    s.members.filter((m) => m.online).map((m) => [m.id, m.alias + ' · ' + m.id.slice(0, 6)]),
  )
  const aircraft = Object.fromEntries(
    s.aircraft.map((a, i) => [
      a.id,
      i +
        1 +
        ' · ' +
        a.setup.aircraft.name +
        ' / ' +
        (s.members.find((m) => m.id === a.owner)?.alias ?? 'Pilot'),
    ]),
  )
  const target = s.members.find((m) => m.id !== s.me && m.online)?.id ?? s.me
  const grantForm = own
    ? '<section class="fleetCard"><h3>Hand off control</h3><p>Confirm the six characters with the other pilot. Call signs are not verified identities. A pilot or agent takes the stick away from the current pilot. Revocation holds the aircraft until a new grant.</p>' +
      select('member', 'Recipient', pilots, target) +
      select(
        'role',
        'Permission',
        Object.fromEntries(Roles.options.map((role) => [role, role + ' · ' + roleInfo[role]])),
        'copilot',
      ) +
      select(
        'craft',
        'Aircraft',
        { ...aircraft, new: 'Independent aircraft · pilot only' },
        s.aircraft[0].id,
      ) +
      select('seconds', 'Duration', { 30: '30 seconds', 300: '5 minutes', 1800: '30 minutes' }, 300) +
      '<label><input type="checkbox" id="worldGrant"> Let this agent change the world for everyone</label>' +
      '<div class="row">' +
      button('net:grant', 'Grant permission', 'accent') +
      button('net:revoke', 'Revoke') +
      button('net:reclaim', 'Take selected aircraft') +
      '</div></section>'
    : ''
  const modes =
    s.grant.role === 'copilot'
      ? '<div class="row">' +
        button('net:less', 'Trim −') +
        button('net:more', 'Trim +') +
        button('net:assist', 'Toggle assist') +
        '</div>'
      : s.grant.role === 'director'
        ? '<div class="row">' +
          button('net:orbit', 'Orbit all views') +
          button('net:chase', 'Chase all views') +
          '</div>'
        : s.grant.role === 'operator'
          ? button('net:anatomy', 'Toggle Flight Anatomy')
          : ''
  slot.innerHTML =
    '<p id="connection" class="connection">' +
    h(ui.network.note) +
    '</p>' +
    '<label>Room code<input readonly id="activeCode" value="' +
    s.room +
    '"></label>' +
    '<p>Connected as ' +
    h(me.alias) +
    ' · ' +
    me.id.slice(0, 6) +
    '. ' +
    roleInfo[me.role] +
    '. Permission through ' +
    new Date(me.expires).toLocaleTimeString() +
    '. Connected flight continues while menus are open.</p>' +
    '<p>' +
    h(craft.setup.aircraft.name) +
    ' · trim ' +
    Math.round(craft.state.controls.trim * 100) +
    '% · assist ' +
    (craft.state.controls.assist ? 'on' : 'off') +
    '</p>' +
    modes +
    '<div class="row">' +
    button('net:back', 'View flight', 'accent') +
    button('net:leave', 'Leave room') +
    (own ? button('net:close', 'Close for everyone') : '') +
    '</div>' +
    '<details><summary>People · ' +
    s.members.length +
    '</summary>' +
    peers +
    '</details>' +
    grantForm +
    '<details><summary>Recent permissions and actions</summary>' +
    s.audit
      .slice(-14)
      .reverse()
      .map(
        (a) =>
          '<p>' +
          new Date(a.at).toLocaleTimeString() +
          ' · ' +
          a.member.slice(0, 6) +
          ' · ' +
          h(a.event) +
          (a.target ? ' → ' + a.target.slice(0, 6) : '') +
          '</p>',
      )
      .join('') +
    '</details>'
}
export async function networkAction(ui: UI, action: string) {
  const rt = ui.rt,
    link = ui.network,
    s = link.fresh
  const [op, cmd] = action.split(':')
  if (op === 'pair') {
    if (s) throw new Error('Use a signed-in companion for shared flight.')
    const c = ui.companion
    if (cmd === 'open') c.open()
    if (cmd === 'grant') c.grant()
    if (cmd === 'revoke') c.revoke()
    if (cmd === 'close') c.close()
    networkPanel(ui)
    return true
  }
  if (op === 'net') {
    if (cmd === 'auth') {
      await logbook(ui)
      await renderCloud(ui)
      el('cloud')?.scrollIntoView()
      return true
    }
    if (cmd === 'join' || cmd === 'create') {
      const code = cmd === 'join' ? z.uuid().parse(val('roomCode').trim()) : undefined
      const alias = val('alias').trim()
      const account = z.object({ signedIn: z.boolean() }).parse(await rpc('me', {}))
      if (!account.signedIn)
        throw new Error('Open Sign in or register first. Solo and the local second window need no account.')
      await link.start(alias, code)
      return true
    }
    if (!s) throw new Error('No connected room.')
    if (cmd === 'back') {
      ui.close()
      return true
    }
    if (cmd === 'leave') {
      try {
        await link.send('leave')
      } catch {
        link.abandon()
      }
      return true
    }
    if (cmd === 'close') {
      if (confirm('End this shared flight for everyone?')) await link.send('close', { confirm: true })
      return true
    }
    if (cmd === 'grant' || cmd === 'reclaim') {
      const role = cmd === 'reclaim' ? 'pilot' : Roles.parse(val('role')),
        member = cmd === 'reclaim' ? s.me : val('member')
      const world = role === 'agent' && tick('worldGrant')
      const to = s.members.find((m) => m.id === member)!
      if (
        cmd === 'grant' &&
        !confirm(
          'Grant ' +
            role +
            ' to ' +
            to.alias +
            ' · ' +
            member.slice(0, 6) +
            ' for ' +
            val('seconds') +
            ' seconds? ' +
            roleInfo[role] +
            (world ? ' This also permits a room-wide reset and world change.' : ''),
        )
      )
        return true
      await link.send('grant', { role, member, craft: val('craft'), seconds: Number(val('seconds')), world })
    }
    if (cmd === 'revoke') await link.send('revoke', { member: val('member') })
    const a = s.aircraft.find((x) => x.id === s.grant.craft)!,
      c = a.state.controls
    if (cmd === 'less' || cmd === 'more')
      await link.do({
        type: 'controls',
        value: { trim: clamp(c.trim + (cmd === 'more' ? 0.05 : -0.05), -1, 1) },
      })
    if (cmd === 'assist') await link.do({ type: 'controls', value: { assist: !c.assist } })
    if (cmd === 'orbit' || cmd === 'chase') await link.do({ type: 'camera', mode: cmd })
    if (cmd === 'anatomy')
      await link.do({
        type: 'experiment',
        id: 'anatomy',
        enabled: !a.composition.some((e) => e.id === 'anatomy'),
      })
    networkPanel(ui)
    return true
  }
  if (!s) return false
  if (op === 'studio' && ['skies', 'split', 'pilot'].includes(cmd)) {
    openStudio(ui, cmd as 'skies' | 'split' | 'pilot')
    return true
  }
  if (['pause', 'reset', 'recover'].includes(op)) {
    if (op === 'pause') await link.do({ type: 'pause', value: !rt.flight.state.paused })
    else if (op === 'reset' || op === 'recover') await link.do({ type: op })
    ui.close()
    return true
  }
  if (
    op === 'menu' ||
    op === 'home' ||
    op === 'flight' ||
    op === 'shows' ||
    op === 'studio' ||
    op === 'lab' ||
    op === 'log' ||
    op === 'map'
  ) {
    openStudio(ui, 'skies')
    return true
  }
  if (['close', 'camera', 'safe', 'help', 'continue', 'sources'].includes(op)) return false
  throw new Error('This is a shared flight. Use Shared Skies to manage access or leave for solo controls.')
}
