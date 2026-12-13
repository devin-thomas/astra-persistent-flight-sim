export const DEFAULT_SEED = 1773

/** Mulberry32 stream. Never use for keys, IDs or security decisions. */
export function random(seed: number) {
  let x = seed >>> 0
  return () => {
    x = (x + 0x6d2b79f5) >>> 0
    let n = Math.imul(x ^ (x >>> 15), 1 | x)
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const rad = Math.PI / 180
export const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
