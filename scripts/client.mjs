import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
export const person = () => ({
  email: randomUUID() + '@example.invalid',
  password: randomBytes(24).toString('hex'),
})
export function client(ctx, origin) {
  const call = async (op, data, expected = 200, as = origin) => {
    const r = await ctx.request.post(origin + '/api/flight?op=' + op, {
      headers: { Origin: as },
      data,
      timeout: 15000,
    })
    const json = await r.json()
    assert.equal(
      r.status(),
      expected,
      op + ' ' + data.action + ': ' + r.status() + ' ' + (json.error ?? 'Unexpected status'),
    )
    return json
  }
  return {
    call,
    auth: (action, info = {}) => call('auth', { action, ...info }),
    library: (body, status) => call('library', body, status),
    room: (body, status) => call('room', body, status),
    share: async (id, status = 200) => {
      const r = await ctx.request.get(origin + '/api/flight?op=share&id=' + id)
      assert.equal(r.status(), status)
      return r.json()
    },
  }
}
