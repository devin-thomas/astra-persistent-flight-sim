import { createServer } from 'node:http'
import flight from '../api/flight.mjs'
import { evidence } from './runner.mjs'
const server = createServer(flight)
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const prefix = 'http://127.0.0.1:' + server.address().port + '/api/flight?op=data&source='
const results = {}
try {
  for (const key of ['weather', 'quakes', 'atlas', 'terrain']) {
    const r = await fetch(prefix + key + '&station=KSAT' + (key === 'terrain' ? '&tile=10/231/424' : ''))
    const item = key === 'terrain' || !r.ok ? null : await r.json()
    results[key] = {
      status: r.status,
      samples: item ? (Array.isArray(item.data) ? item.data.length : item.data.station) : null,
      media: r.headers.get('content-type'),
    }
    console.log(key, results[key])
  }
  evidence('public-data', { results })
} finally {
  server.close()
}
