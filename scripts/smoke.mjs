import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import endpoint from '../api/flight.mjs'
import { synthetic, checkFlight } from './flight-check.mjs'
import { evidence } from './runner.mjs'
if (process.env.VERCEL || process.env.ASTRA_DATABASE_URL)
  throw new Error('Run this check only in a fresh local test environment')
process.env.ASTRA_LOCAL = '1'
process.env.ASTRA_FIXTURES = '1'
const s = createServer(endpoint)
s.listen(0, '127.0.0.1')
await once(s, 'listening')
try {
  const origin = 'http://127.0.0.1:' + s.address().port
  const request = async (path, options) => {
    assert.ok(path.startsWith('/api/flight?op='))
    return fetch(origin + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) })
  }
  const result = await checkFlight(request, origin, synthetic(), (...values) => console.log(...values))
  evidence('compiled-route', { entry: 'api/flight.mjs', database: 'in-memory SQLite', ...result })
} finally {
  s.close()
}
