import { z } from 'zod'
import { activityId } from './activity.ts'
export const Traffic = z.enum(['owner', 'test', 'unknown'])
export const Signal = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('visit'), value: z.literal('page') }),
  z.strictObject({ kind: z.literal('renderer'), value: z.enum(['webgl2', 'webgpu', 'unavailable']) }),
  z.strictObject({ kind: z.literal('activity'), value: activityId }),
  z.strictObject({
    kind: z.literal('error'),
    value: z.enum(['render', 'script', 'impact', 'data', 'import', 'storage']),
  }),
  z.strictObject({ kind: z.literal('connection'), value: z.enum(['entered', 'lost', 'returned', 'left']) }),
])
export type Signal = z.infer<typeof Signal>
export const Batch = z.strictObject({
  v: z.literal(1),
  event: z.uuid(),
  traffic: Traffic,
  facts: z.array(Signal).min(1).max(48),
})
