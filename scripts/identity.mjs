import assert from 'node:assert/strict'
import { run, evidence, out } from './runner.mjs'
import { client, person } from './client.mjs'
await run(async (browser, origin) => {
  const a = await browser.newContext({ viewport: { width: 760, height: 520 }, reducedMotion: 'reduce' })
  const b = await browser.newContext()
  const guest = await browser.newContext({ viewport: { width: 590, height: 420 }, reducedMotion: 'reduce' })
  const alice = client(a, origin),
    bob = client(b, origin),
    publicUser = client(guest, origin)
  const errors = [],
    page = await a.newPage(),
    login = person()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('dialog', (d) => d.accept())
  page.setDefaultTimeout(40000)
  const go = async (action) =>
    page
      .locator('[data-action="' + action + '"]:visible')
      .first()
      .click()
  await page.goto(origin + '/?backend=webgl2&safe=1')
  await page.waitForFunction(() => !!window.flightProbe)
  await go('launch')
  await page.waitForFunction(() => Number(document.querySelector('#speed').textContent) > 0)
  await page.waitForTimeout(800)
  await go('menu')
  await go('log')
  await go('cloud:load')
  await page.fill('#email', login.email)
  await page.fill('#password', login.password)
  await go('cloud:register')
  await page.locator('[data-action="cloud:create"]').waitFor()
  assert.ok((await a.cookies()).some((c) => c.httpOnly))
  await go('cloud:create')
  await page.locator('[data-action^="cloud:read:"]').waitFor()
  await page.screenshot({ path: out + '/cloud.png' })
  const x = (await alice.library({ action: 'list' })).objects[0],
    id = x.id
  const data = (await alice.library({ action: 'read', id })).data
  assert.ok(data.replay.path.length > 1)
  await publicUser.library({ action: 'list' }, 401)
  await bob.auth('register', person())
  assert.deepEqual(await bob.library({ action: 'list' }), { objects: [], shares: [] })
  for (const op of [
    { action: 'read' },
    { action: 'update', data, revision: 1 },
    { action: 'delete', revision: 1, confirm: true },
    { action: 'publish', revision: 1, kind: 'world', confirm: true },
  ])
    await bob.library({ ...op, id }, 404)
  await alice.call('library', { action: 'list' }, 403, 'https://outside.invalid')
  await alice.library({ action: 'delete', id, revision: 1 }, 400)
  await alice.library({ action: 'create', data: { ...data, secretField: 1 } }, 400)
  const update = { action: 'update', data: { ...data, name: 'Revision two' }, id, revision: 1 }
  await alice.library(update)
  await alice.library({ ...update, data }, 409)
  assert.equal((await alice.library({ action: 'read', id })).data.name, 'Revision two')
  const kinds = ['configuration', 'world', 'route', 'replay', 'ghost', 'discoveries']
  for (const kind of kinds) {
    const item = await alice.library({ action: 'publish', id, revision: 2, kind, confirm: true })
    const key = item.objectId
    const view = await publicUser.share(key)
    assert.equal(view.content.kind, kind)
    const text = JSON.stringify(view)
    assert.ok(
      !text.includes(login.email) &&
        !text.includes('Revision two') &&
        !text.includes('bindings') &&
        !text.includes(data.id) &&
        !text.includes(id),
    )
    if (kind === 'replay') {
      const p = await guest.newPage()
      p.on('pageerror', (e) => errors.push(e.message))
      await p.goto(origin + '/?backend=webgl2&safe=1#share=' + key)
      await p.locator('[data-action="openShare"]').click()
      await p.getByText('Flight paused').waitFor()
      await p.close()
    }
    await bob.library({ action: 'revoke', id: key, confirm: true }, 404)
    if (kind !== 'discoveries') await alice.library({ action: 'revoke', id: key, confirm: true })
    else await alice.library({ action: 'delete', id, revision: 2, confirm: true })
    await publicUser.share(key, 404)
  }
  await alice.auth('logout')
  await alice.library({ action: 'list' }, 401)
  await alice.auth('login', login)
  assert.deepEqual(await alice.library({ action: 'list' }), { objects: [], shares: [] })
  assert.deepEqual(errors, [])
  evidence('identity', {
    browser: browser.version(),
    storage: 'loopback SQLite :memory: with Better Auth',
    contexts: 3,
    otherIdentityAccessDenied: true,
    concurrentRevisionRejected: true,
    csrfDenied: true,
    confirmedDeleteRequired: true,
    publicProjections: kinds,
    linksRevoked: true,
    replayOpenedAsGuest: true,
    orphanLinks: 0,
  })
})
