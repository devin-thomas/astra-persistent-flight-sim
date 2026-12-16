import { HZ } from '../engine/sim.ts'
import { track, type Sequence } from '../experiments/director.ts'

// Northpoint, recorded KSAT conditions. One fifth of the sampled wind
// keeps the uncorrected hop inside the runway through the landing flare.
// Only the weather input affects flight; the rain studies are visual.
export const wetWind = 0.2
const sequence: Sequence = {
  v: 1,
  frames: [
    { t: 0, azimuth: 1.31, elevation: 0.113, distance: 14, fov: 38 },
    { t: 9.75, azimuth: 1.03, elevation: 0.086, distance: 12.5, fov: 35 },
    { t: 14, azimuth: 0.87, elevation: 0.082, distance: 14, fov: 38 },
    { t: 22, azimuth: 0.46, elevation: 0.29, distance: 23, fov: 42 },
    { t: 30, azimuth: -0.38, elevation: 0.34, distance: 24, fov: 44 },
    { t: 38, azimuth: -0.91, elevation: 0.085, distance: 15, fov: 38 },
    { t: 42, azimuth: -1.13, elevation: 0.079, distance: 12.9, fov: 35 },
    { t: 49, azimuth: -1.33, elevation: 0.124, distance: 14, fov: 36 },
    { t: 59, azimuth: -1.76, elevation: 0.24, distance: 17, fov: 40 },
  ],
}

// Never change a pilot's own Director keyframes to run the showcase.
// A narrow view needs more room for the wings, not a wider-angle lens.
export function wetShot(tick: number, aspect: number, reduced: boolean) {
  const pose = track(sequence, reduced ? 9.75 : tick / HZ)
  pose.distance *= Math.max(1, 1.55 / Math.max(0.13, aspect))
  return pose
}
