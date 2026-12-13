import { z } from 'zod'
import { clamp } from './random.ts'
import { type Controls, neutral } from './sim.ts'

export const actions = [
  'pull',
  'push',
  'left',
  'right',
  'rudderLeft',
  'rudderRight',
  'power',
  'idle',
  'brake',
  'trimUp',
  'trimDown',
] as const
export type Action = (typeof actions)[number]
const Key = z
  .string()
  .regex(
    /^(?:Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Space|Shift(?:Left|Right)|Control(?:Left|Right)|Bracket(?:Left|Right)|Minus|Equal|Comma|Period|Semicolon)$/,
  )
const index = z.int().min(-1).max(63)
const channel = z.strictObject({ device: z.int().min(0).max(15), index, invert: z.boolean() })
export const Bindings = z.strictObject({
  keys: z
    .record(z.enum(actions), Key)
    .refine(
      (keys) => new Set(Object.values(keys)).size === actions.length,
      'Each action needs a distinct key',
    ),
  deadzone: z.number().min(0).max(0.75),
  axes: z.strictObject({ roll: channel, pitch: channel, yaw: channel, throttle: channel }),
  brakeButton: index,
  throttleUp: index,
  throttleDown: index,
  mouseSensitivity: z.number().min(0.2).max(3),
})
export type Bindings = z.infer<typeof Bindings>
export const defaults: Bindings = {
  keys: {
    pull: 'ArrowDown',
    push: 'ArrowUp',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    rudderLeft: 'KeyA',
    rudderRight: 'KeyD',
    power: 'KeyW',
    idle: 'KeyS',
    brake: 'Space',
    trimUp: 'BracketRight',
    trimDown: 'BracketLeft',
  },
  deadzone: 0.11,
  axes: {
    roll: { device: 0, index: 0, invert: false },
    pitch: { device: 0, index: 1, invert: false },
    yaw: { device: 0, index: 2, invert: false },
    throttle: { device: 0, index: -1, invert: true },
  },
  brakeButton: 0,
  throttleUp: 7,
  throttleDown: 6,
  mouseSensitivity: 1,
}
export type Device = { connected: boolean; axes: readonly number[]; buttons: readonly { value: number }[] }
const axis = (n: number, d: number) =>
  Number.isFinite(n) ? Math.sign(n) * clamp((Math.abs(n) - d) / (1 - d), 0, 1) : 0
export class Input {
  bindings: Bindings = structuredClone(defaults)
  keys = new Set<string>()
  sticks = new Map<number, Partial<Controls>>()
  pads: (Device | null)[] = []
  blocked = new Set<number>()
  changes: Partial<Controls> = {}
  bind(config: unknown) {
    const parsed = Bindings.parse(config)
    this.clear()
    this.bindings = parsed
  }
  clear() {
    this.keys.clear()
    this.sticks.clear()
    this.pads = []
    this.changes = {}
  }
  key(code: string, pressed: boolean) {
    if (!Object.values(this.bindings.keys).includes(code)) return false
    if (pressed) this.keys.add(code)
    else this.keys.delete(code)
    return true
  }
  drag(id: number, x: number, y: number, mouse = false) {
    const gain = mouse ? this.bindings.mouseSensitivity : 1
    this.sticks.set(id, { roll: axis(x * gain, 0.055), pitch: axis(y * gain, 0.055) })
  }
  disconnect(index: number) {
    this.pads[index] = null
    this.blocked.add(index)
  }
  connect(index: number) {
    this.blocked.delete(index)
  }
  poll(pads: (Device | null)[]) {
    this.pads = pads.map((d, i) => (!this.blocked.has(i) && d?.connected ? d : null))
  }
  steering() {
    const { axes, deadzone, brakeButton, throttleUp, throttleDown } = this.bindings
    return (
      [axes.roll, axes.pitch, axes.yaw].some(
        ({ device, index }) => Math.abs(this.pads[device]?.axes[index] ?? 0) > deadzone,
      ) || [brakeButton, throttleUp, throttleDown].some((i) => (this.pads[0]?.buttons[i]?.value ?? 0) > 0.2)
    )
  }
  sample(previous: Controls, dt: number): Controls {
    const b = this.bindings,
      down = (name: Action) => Number(this.keys.has(b.keys[name]))
    const button = (i: number) => clamp(this.pads[0]?.buttons[i]?.value || 0, 0, 1)
    const analog = (name: keyof Bindings['axes']) => {
      const m = b.axes[name],
        n = this.pads[m.device]?.axes[m.index]
      if (n === undefined || !Number.isFinite(n)) return undefined
      const value = clamp(n, -1, 1) * (m.invert ? -1 : 1)
      return name === 'throttle' ? (value + 1) * 0.5 : axis(value, b.deadzone)
    }
    const s = neutral()
    s.assist = previous.assist
    s.roll = down('right') - down('left') || (analog('roll') ?? 0)
    s.pitch = down('pull') - down('push') || (analog('pitch') ?? 0)
    s.yaw = down('rudderRight') - down('rudderLeft') || (analog('yaw') ?? 0)
    s.throttle = clamp(
      (analog('throttle') ?? previous.throttle) +
        dt * 0.47 * (down('power') - down('idle') + button(b.throttleUp) - button(b.throttleDown)),
      0,
      1,
    )
    s.brake = Math.max(down('brake'), button(b.brakeButton))
    s.trim = clamp(previous.trim + dt * 0.48 * (down('trimUp') - down('trimDown')), -1, 1)
    for (const value of this.sticks.values()) Object.assign(s, value)
    Object.assign(s, this.changes)
    this.changes = {}
    return s
  }
}
