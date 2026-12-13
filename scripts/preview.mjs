// Explicit preview-build check of the *previous* deployment on this same branch.
// Not an HTTP endpoint. Never send the Vercel credential to another host, log it,
// place it into a URL, enable a bypass, or retrieve a project environment file.
import { synthetic, checkFlight } from './flight-check.mjs'
import { postgres } from '../server/storage.ts'
import assert from 'node:assert/strict'

const env = process.env
let stage = 'scope'
const log = (...parts) => console.log('[flight-preview]', ...parts)
async function run() {
  const sha = process.argv[2]
  assert.ok(/^[a-f0-9]{40}$/.test(sha) && sha === env.VERCEL_GIT_COMMIT_SHA)
  assert.ok(env.VERCEL === '1' && env.VERCEL_ENV === 'preview')
  assert.ok(
    env.VERCEL_GIT_REPO_OWNER === 'devin-thomas' &&
      env.VERCEL_GIT_REPO_SLUG === 'astra-persistent-flight-sim',
  )
  assert.ok(env.VERCEL_GIT_COMMIT_REF === 'dot/astra-flight-sim')
  stage = 'same branch host'
  const host = env.VERCEL_BRANCH_URL
  assert.ok(/^[a-z0-9-]+-git-dot-astra-flight-sim-[a-z0-9-]+\.vercel\.app$/.test(host))
  const origin = 'https://' + host
  assert.ok(origin === env.ASTRA_ORIGIN && env.ASTRA_STORAGE === 'isolated')
  stage = 'trusted sources'
  assert.ok(env.VERCEL_OIDC_TOKEN)
  const request = async (path, options = {}) => {
    const url = new URL(path, origin)
    assert.ok(url.origin === origin && path.startsWith('/') && !url.username && !url.password)
    const response = await fetch(url, {
      ...options,
      cache: 'no-store',
      redirect: 'manual',
      headers: { ...options.headers, 'x-vercel-trusted-oidc-idp-token': env.VERCEL_OIDC_TOKEN },
      signal: AbortSignal.timeout(25000),
    })
    if (response.status >= 300 && response.status < 400) throw new Error('unexpected redirect')
    return response
  }
  const root = await request('/')
  log('root', root.status)
  assert.ok(root.ok)
  stage = 'application revision'
  const html = await root.text()
  assert.ok(
    html.includes('<meta name="astra-build" content="' + sha + '">') &&
      html.includes('Astra | Flight laboratory'),
  )
  log('matched', sha)
  const bundle = html.match(/src="(\/assets\/[A-Za-z0-9_.-]+\.js)"/)?.[1]
  assert.ok(bundle)
  const js = await request(bundle)
  assert.ok(
    js.ok &&
      js.headers.get('content-type')?.includes('javascript') &&
      (await js.arrayBuffer()).byteLength > 10000,
  )
  const schema = await request('/openapi.json')
  assert.ok(schema.ok && (await schema.json()).paths['/api/flight'])
  log('script + OpenAPI OK')
  stage = 'compiled application'
  const api = await request('/api/flight?op=schema')
  log('API', api.status)
  assert.ok(api.ok && (await api.json()).api === 'Astra Flight')

  stage = 'isolated preview database'
  const db = postgres(env.ASTRA_DATABASE_URL)
  const account = synthetic()
  const emails = account.map((p) => p.email)
  assert.ok(emails.length === 2 && emails.every((x) => /^[a-f0-9-]{36}@example\.invalid$/.test(x)))
  let reserved = false
  try {
    const absent = await db.query('SELECT 1 FROM "user" WHERE email=ANY($1::text[])', [emails])
    assert.equal(absent.rowCount, 0)
    reserved = true
    stage = 'HTTP transaction'
    const result = await checkFlight(request, origin, account, log)
    log('transaction OK', JSON.stringify(result))
  } finally {
    const before = stage
    stage = 'synthetic account cleanup'
    try {
      if (reserved) {
        const client = await db.connect()
        try {
          await client.query('BEGIN')
          const users = await client.query('SELECT id FROM "user" WHERE email=ANY($1::text[]) FOR UPDATE', [
            emails,
          ])
          const ids = users.rows.map((r) => r.id)
          assert.ok(ids.length <= 2)
          // Strictly the throwaway users created in this invocation. Application
          // shares and credential/session rows cascade under foreign keys.
          for (const table of ['astra_rooms', 'astra_objects']) {
            await client.query('DELETE FROM ' + table + ' WHERE owner=ANY($1::text[])', [ids])
          }
          const deleted = await client.query(
            'DELETE FROM "user" WHERE id=ANY($1::text[]) AND email=ANY($2::text[])',
            [ids, emails],
          )
          assert.equal(deleted.rowCount, ids.length)
          const objects = ['astra_rooms', 'astra_objects', 'astra_shares']
          for (const table of [...objects, 'session', 'account']) {
            const key = objects.includes(table) ? 'owner' : '"userId"'
            const rest = await client.query(
              'SELECT 1 FROM "' + table + '" WHERE ' + key + '=ANY($1::text[]) LIMIT 1',
              [ids],
            )
            assert.equal(rest.rowCount, 0)
          }
          await client.query('COMMIT')
          log('synthetic identities removed', deleted.rowCount, 'orphan rows 0')
        } catch (error) {
          await client.query('ROLLBACK')
          throw error
        } finally {
          client.release()
        }
      }
    } finally {
      await db.end()
    }
    stage = before
  }
  log('PASSED', sha)
}
// An error might contain a response payload or a database detail. Only the
// static stage and numeric HTTP status are printed by this diagnostic.
run().catch(() => {
  log('FAILED OR UNAVAILABLE:', stage)
  process.exitCode = 1
})
