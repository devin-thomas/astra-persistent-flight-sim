import { z } from 'zod'
import type { Density } from '../view/scenery.ts'
export const profiles = {
  economy: { scale: 0.7, trees: 420, range: 6100, clouds: 12, resolution: 76, particles: 1800, grid: 56 },
  balanced: { scale: 1, trees: 2200, range: 8150, clouds: 31, resolution: 124, particles: 8100, grid: 96 },
  enhanced: { scale: 1, trees: 6300, range: 12300, clouds: 48, resolution: 206, particles: 32768, grid: 160 },
  extreme: {
    scale: 1.15,
    trees: 15200,
    range: 15900,
    clouds: 82,
    resolution: 308,
    particles: 98304,
    grid: 256,
  },
}
export const profileNames = ['economy', 'balanced', 'enhanced', 'extreme'] as const
export const Profile = z.enum(['auto', ...profileNames, 'uncapped'])
export type Profile = z.infer<typeof Profile>
export const Quality = z.strictObject({
  mode: Profile,
  pixels: z.number().min(0.35).max(1.35),
  density: z.number().min(0.25).max(4),
  particles: z.int().min(0).max(3000000),
  grid: z.int().min(0).max(1536),
})
export type Quality = z.infer<typeof Quality>
export const automatic: Quality = { mode: 'auto', pixels: 1, density: 1, particles: 0, grid: 0 }
export class Budget {
  index = 1
  slow = 0
  fast = 0
  cooldown = 0
  config: Quality = { ...automatic }
  constructor(low = false) {
    if (low) this.index = 0
  }
  configure(input: Quality, confirm = false) {
    const parsed = Quality.parse(input)
    if (parsed.mode === 'uncapped' && !confirm)
      throw new Error('Confirm experimental workload before enabling it.')
    this.config = parsed
    this.fast = this.slow = 0
    this.cooldown = 90
  }
  get name() {
    return this.config.mode === 'auto' ? profileNames[this.index] : this.config.mode
  }
  get levels(): Density {
    const mode = this.name,
      base = profiles[mode === 'uncapped' ? 'extreme' : mode],
      c = this.config
    const ceiling = mode === 'uncapped' ? 3000000 : profiles.extreme.particles
    const maxGrid = mode === 'uncapped' ? 1536 : profiles.extreme.grid
    return {
      ...base,
      scale: base.scale * c.pixels,
      trees: Math.floor(base.trees * c.density),
      clouds: Math.ceil(base.clouds * Math.sqrt(c.density)),
      particles: Math.min(ceiling, c.particles || base.particles),
      grid: Math.min(maxGrid, c.grid || base.grid),
    }
  }
  /** Escalate only with sustained headroom; retreat earlier. Never change physics. */
  sample(ms: number) {
    if (this.config.mode !== 'auto' || !Number.isFinite(ms) || ms <= 0) return false
    if (this.cooldown > 0) {
      this.cooldown--
      return false
    }
    this.slow = ms > 26 ? this.slow + 1 : Math.max(0, this.slow - 2)
    this.fast = ms < 18 ? this.fast + 1 : Math.max(0, this.fast - 4)
    const change = this.slow >= 35 && this.index > 0 ? -1 : this.fast >= 240 && this.index < 3 ? 1 : 0
    if (!change) return false
    this.index += change
    this.cooldown = 210
    this.slow = this.fast = 0
    return true
  }
  safe() {
    this.configure({ ...automatic, mode: 'economy', pixels: 0.82 })
  }
  get estimatedMiB() {
    const d = this.levels
    return (
      Math.round(
        ((d.resolution ** 2 * 130 + d.grid ** 2 * 48 + d.particles * 48 + d.trees * 128) / 1048576) * 10,
      ) / 10
    )
  }
}
