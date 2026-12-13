import { z } from 'zod'
import { trainer } from './sim.ts'
export const ids = z.enum(['prop', 'jet', 'glider', 'halo'])
export const AircraftDefinition = z
  .strictObject({
    v: z.literal(1),
    id: ids,
    name: z.string().trim().min(1).max(36),
    mass: z.number().min(220).max(17000),
    area: z.number().min(7).max(120),
    thrust: z.number().min(500).max(98000),
    cruise: z.number().min(22).max(260),
    drag: z.number().min(0.012).max(0.09),
    liftSlope: z.number().min(2).max(7),
    maxLift: z.number().min(1).max(2.7),
    rollRate: z.number().min(0.45).max(4),
    pitchRate: z.number().min(0.25).max(1.75),
    stallAngle: z.number().min(9).max(28),
    accent: z.string().regex(/^#[a-f0-9]{6}$/i),
  })
  .refine(
    (a) => (a.mass * 9.81) / (0.6125 * a.area * a.cruise * a.cruise) < Math.min(0.96, a.maxLift * 0.82),
    'Cruise speed must exceed stall speed',
  )
export type Aircraft = z.infer<typeof AircraftDefinition>
export type Archetype = Aircraft['id']
export const fleet: Record<Archetype, Aircraft> = {
  prop: { ...trainer, v: 1, id: 'prop', name: 'Kestrel P-6', accent: '#ef3153' },
  jet: {
    v: 1,
    id: 'jet',
    name: 'Vector J-2',
    mass: 5350,
    area: 32,
    thrust: 31500,
    cruise: 148,
    drag: 0.024,
    liftSlope: 3.7,
    maxLift: 1.4,
    rollRate: 3.2,
    pitchRate: 1.12,
    stallAngle: 21,
    accent: '#328cf5',
  },
  glider: {
    v: 1,
    id: 'glider',
    name: 'Zephyr 18',
    mass: 490,
    area: 14,
    thrust: 870,
    cruise: 33,
    drag: 0.014,
    liftSlope: 5.7,
    maxLift: 1.72,
    rollRate: 0.82,
    pitchRate: 0.54,
    stallAngle: 14,
    accent: '#41b399',
  },
  halo: {
    v: 1,
    id: 'halo',
    name: 'Halo lift ring',
    mass: 1850,
    area: 43,
    thrust: 13200,
    cruise: 46,
    drag: 0.064,
    liftSlope: 3.5,
    maxLift: 2.14,
    rollRate: 2.45,
    pitchRate: 1.42,
    stallAngle: 25,
    accent: '#ab71fc',
  },
}
export const handling: Record<Archetype, string> = {
  prop: 'Balanced trainer · 111 kt',
  jet: 'High-speed twin · 288 kt',
  glider: 'Self-launching sailplane · 64 kt',
  halo: 'Annular lifting body · 89 kt',
}
