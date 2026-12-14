import { run, evidence, out } from './runner.mjs'
import { client, person } from './client.mjs'
import { randomUUID } from 'node:crypto'
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
await run(async (browser, origin) => {
  const errors = []
  // FLT-059 runs the original authority assertions again with a slower
  // observer and deliberately different raster sizes. No grants are mocked.
  const mixed = process.argv.includes('--profiles')
  let delayedSyncs = 0
  const resize = (p) => p.locator('canvas#sky').evaluate((c) => [c.width, c.height])
  const rasters = []

  const ctx = () => browser.newContext({ viewport: { width: 720, height: 480 }, reducedMotion: 'reduce' })
  const a = await ctx(),
    b = await ctx(),
    d = await ctx()
  const alice = client(a, origin),
    bob = client(b, origin),
    bot = client(d, origin)
  const make = async (context) => {
    const page = await context.newPage()
    page.setDefaultTimeout(50000)
    if (mixed && context === b) {
      await page.route(
        (u) => u.origin === origin && u.searchParams.get('op') === 'room',
        async (route) => {
          const request = route.request()
          if (delayedSyncs >= 5 || request.method() !== 'POST' || request.postDataJSON()?.action !== 'sync')
            return route.continue()
          const response = await route.fetch()
          await new Promise((r) => setTimeout(r, 110))
          delayedSyncs++
          await route.fulfill({ response })
        },
      )
    }

    page.on('pageerror', (e) => errors.push(e.message))
    page.on('dialog', (d) => d.accept())
    let latest, key
    page.on('response', async (r) => {
      if (!r.url().endsWith('?op=room') || !r.ok()) return
      const body = r.request().postDataJSON()
      const obj = await r.json().catch(() => null)
      if (!obj?.room) return
      key = body.client
      if (
        !latest ||
        obj.revision > latest.revision ||
        (obj.revision === latest.revision && obj.serverTime > latest.serverTime)
      )
        latest = obj
    })
    const act = async (action) =>
      page
        .locator('[data-action="' + action + '"]:visible')
        .first()
        .click()
    await page.goto(origin + '/?backend=webgl2&safe=1')
    await page.waitForFunction(() => !!window.flightProbe)
    if (mixed) {
      await act('settings')
      await page.selectOption('#profile', context === a ? 'balanced' : 'economy')
      for (const id of ['pixels', 'density'])
        await page.locator('#' + id).evaluate((el) => {
          el.value = '1'
          el.dispatchEvent(new Event('input', { bubbles: true }))
        })
      await page.locator('dialog[open] [data-action="saveSettings"]').click()
      rasters[context === a ? 0 : 1] = await resize(page)
    }
    await act('shows')
    return {
      page,
      act,
      get latest() {
        return latest
      },
      get client() {
        return key
      },
    }
  }
  await Promise.all([alice, bob, bot].map((x) => x.auth('register', person())))
  const [host, peer] = await Promise.all([make(a), make(b)])
  const until = async (fn, description) => {
    const stop = Date.now() + 30000
    while (!fn()) {
      if (Date.now() > stop)
        throw new Error(
          'Timed out: ' +
            description +
            ' / ' +
            (await host.page.locator('#error').textContent()) +
            ' / ' +
            (await peer.page.locator('#error').textContent()),
        )
      await new Promise((r) => setTimeout(r, 150))
    }
  }
  await host.act('show:skies')
  await host.page.fill('#alias', 'Host')
  await host.act('net:create')
  await until(() => host.latest, 'host online')
  const room = host.latest.room
  await peer.act('show:split')
  await peer.page.fill('#alias', 'Companion')
  await peer.page.fill('#roomCode', room)
  await peer.act('net:join')
  await until(() => host.latest?.members.length === 2 && peer.latest, 'observer joined')
  assert.equal(peer.latest.grant.role, 'spectator')
  const peerId = peer.latest.me
  const control = { type: 'controls', value: { trim: 0.1 } }
  const asPeer = (s, command) => ({
    action: 'do',
    seq: s.next,
    client: peer.client,
    room,
    command,
    grant: s.grant.id,
  })
  await bob.room(asPeer(peer.latest, control), 403)
  await host.act('studio:skies')
  const grant = async (id, role, craft = host.latest.aircraft[0].id, world = false) => {
    await host.page.selectOption('#member', id)
    await host.page.selectOption('#role', role)
    await host.page.selectOption('#craft', craft)
    if (world) await host.page.check('#worldGrant')
    await host.act('net:grant')
    await until(() => host.latest.members.find((m) => m.id === id)?.role === role, 'owner grant ' + role)
  }
  const revoke = async (id) => {
    await host.page.selectOption('#member', id)
    await host.act('net:revoke')
    await until(() => host.latest.members.find((m) => m.id === id)?.role === 'spectator', 'owner revoke')
  }
  await grant(peerId, 'copilot')
  await until(() => peer.latest.grant.role === 'copilot', 'companion grant')
  await peer.act('studio:split')
  await peer.act('net:more')
  await until(
    () =>
      host.latest.aircraft[0].state.controls.trim === 0.05 &&
      peer.latest.aircraft[0].state.controls.trim === 0.05,
    'paired trim',
  )
  const stale = asPeer(peer.latest, control)
  await revoke(peerId)
  await bob.room(stale, 403)
  await until(() => peer.latest.grant.role === 'spectator', 'revoke received')
  await grant(peerId, 'pilot', 'new')
  await until(() => peer.latest.aircraft.length === 2 && host.latest.aircraft.length === 2, 'shared skies')
  await peer.act('net:back')
  await peer.page.keyboard.down('ArrowRight')
  await until(
    () => host.latest.aircraft[1].state.bank > 0.1 && peer.latest.aircraft[1].state.bank > 0.1,
    'peer bank reached host',
  )
  await peer.page.keyboard.up('ArrowRight')
  await until(() => host.latest.aircraft[1].state.controls.roll === 0, 'stick released')
  await peer.page.screenshot({ path: out + '/shared.png' })
  if (mixed) {
    assert.deepEqual(await resize(host.page), rasters[0])
    assert.deepEqual(await resize(peer.page), rasters[1])
    assert.equal(rasters[0][0], 720)
    assert.ok(rasters[0][0] > rasters[1][0])
    assert.ok(delayedSyncs > 0)
  }
  const before = peer.latest.serverTime
  await b.setOffline(true)
  await peer.page.waitForTimeout(1100)
  await b.setOffline(false)
  await until(() => peer.latest.serverTime > before + 1100, 'recovered connection')
  await revoke(peerId)
  await until(() => peer.latest.grant.role === 'spectator', 'pilot revoked')
  const botID = randomUUID(),
    base = { client: botID, room }
  const sync = () => bot.room({ ...base, action: 'sync' })
  let agent = await bot.room({ ...base, action: 'join', alias: 'Agent' })
  await until(() => host.latest.members.length === 3, 'agent joined')
  const agentId = agent.me
  const run = (cmd, status = 200) =>
    bot.room({ ...base, action: 'do', grant: agent.grant.id, seq: agent.next, command: cmd }, status)
  await run({ type: 'telemetry' }, 403)
  await grant(agentId, 'agent', host.latest.aircraft[0].id, true)
  agent = await sync()
  const info = await (await a.request.get(origin + '/api/flight?op=schema')).json()
  agent = await run({ type: 'world', world: info.worlds.dream })
  agent = await run({ type: 'aircraft', aircraft: info.aircraft.halo })
  agent = await run({ type: 'experiment', id: 'anatomy', enabled: true, value: 1.6 })
  const prev = agent
  agent = await run({ type: 'controls', value: { roll: 0.36 } })
  await bot.room(
    {
      ...base,
      action: 'do',
      grant: prev.grant.id,
      seq: prev.next,
      command: { type: 'controls', value: { roll: 0.36 } },
    },
    409,
  )
  await until(
    () => host.latest.aircraft[0].setup.world.kind === 'dream' && host.latest.aircraft[0].state.bank > 0.15,
    'agent driving',
  )
  agent = await run({ type: 'controls', value: { roll: 0 } })
  agent = await run({ type: 'telemetry' })
  assert.equal(agent.aircraft[0].setup.aircraft.id, 'halo')
  assert.equal(agent.aircraft[0].composition[0].value, 1.6)
  assert.ok(agent.aircraft[0].state.tick > 0)
  agent = await run({ type: 'replay', operation: 'read' })
  assert.ok(agent.replay.inputs.length > 0)
  agent = await run({ type: 'camera', mode: 'orbit' })
  agent = await run({ type: 'capture' })
  const imageRequest = { ...base, action: 'image', grant: agent.grant.id, request: agent.requested }
  await until(() => host.latest.audit.some((e) => e.event === 'scene captured'), 'virtual scene capture')
  const still = await bot.room(imageRequest)
  const png = Buffer.from(still.image.split(',')[1], 'base64')
  const pic = PNG.sync.read(png)
  assert.ok(new Set(pic.data).size > 80)
  writeFileSync(out + '/remote.png', png)
  await revoke(agentId)
  await run({ type: 'recover' }, 403)
  await bot.room(imageRequest, 403)
  await host.act('net:close')
  await host.page.getByText('Solo flight restored').waitFor()
  await bot.room({ ...base, action: 'sync' }, 404)
  assert.deepEqual(errors, [])
  evidence(mixed ? 'shared-profiles' : 'shared', {
    ...(mixed ? { profiles: ['Balanced', 'Economy'], rasters, delayedSyncs, delayedMs: 110 } : {}),
    browser: browser.version(),
    backend: 'webgl2',
    storage: 'in-memory SQLite with Better Auth',
    contexts: 3,
    authority: 'server HTTP + versioned SQL',
    otherContexts: 'real browser + independent authenticated agent client',
    readOnlyDefault: true,
    pairedTrim: 0.05,
    simultaneousAircraft: 2,
    peerBankSeenByHost: true,
    offlineInjectionMs: 1100,
    reconnected: true,
    agentWorld: 'dream',
    agentCraft: 'halo',
    agentAnatomy: 1.6,
    replayedCommandDenied: true,
    remoteCapture: { width: pic.width, height: pic.height },
    revokedCommandAndCaptureDenied: true,
    closedRoomUnavailable: true,
    soloRestored: true,
  })
})
