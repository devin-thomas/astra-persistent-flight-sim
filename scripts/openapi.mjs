import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { RoomOp, Snapshot } from '../src/engine/session.ts'
const present = (schema) => ({ 'application/json': { schema } })
const response = (description) => ({
  description,
  content: present({ type: 'object', required: ['error'], properties: { error: { type: 'string' } } }),
})
const schema = (t) => z.toJSONSchema(t, { target: 'draft-2020-12', reused: 'inline' })
const document = {
  openapi: '3.1.0',
  info: {
    title: 'Astra shared flight',
    version: '1.0.0',
    description:
      'Use your own Better Auth session. Joins observe only. Explicit grants bind room, account, session and client. See /agent.html.',
  },
  servers: [{ url: '/' }],
  paths: {
    '/api/flight': {
      post: {
        operationId: 'sharedFlight',
        summary: 'Join, synchronize, grant, revoke, control or leave an authoritative flight',
        security: [{ session: [] }, { loopback: [] }],
        parameters: [
          { in: 'query', name: 'op', required: true, schema: { type: 'string', enum: ['room'] } },
          {
            in: 'header',
            name: 'Origin',
            required: true,
            schema: { type: 'string' },
            description: 'The same exact origin. Browsers supply this header.',
          },
        ],
        requestBody: { required: true, content: present(schema(RoomOp)) },
        responses: {
          200: {
            description: 'Scoped snapshot or close acknowledgment',
            content: present({
              oneOf: [
                schema(Snapshot),
                { type: 'object', required: ['closed'], properties: { closed: { const: true } } },
              ],
            }),
          },
          400: response('Invalid operation or command'),
          401: response('No authenticated session'),
          403: response('No applicable grant or bad origin'),
          404: response('Room unavailable'),
          409: response('Out of order, capture pending or revision conflict'),
          410: response('Lease expired; join again'),
          413: response('Transport buffer exceeded'),
          415: response('Expected JSON'),
          422: response('Unsupported for this aircraft'),
          503: response('Service not configured or unavailable'),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      session: { type: 'apiKey', in: 'cookie', name: '__Secure-astra.session_token' },
      loopback: {
        type: 'apiKey',
        in: 'cookie',
        name: 'astra.session_token',
        description: 'Loopback-only synthetic testing',
      },
    },
  },
}
writeFileSync('dist/openapi.json', JSON.stringify(document) + '\n')
