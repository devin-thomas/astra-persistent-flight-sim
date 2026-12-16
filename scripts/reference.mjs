// One sampler for the live regression and independent receipt check.
import { PNG } from 'pngjs'
export function reference(image) {
  const { width, height, data } = PNG.sync.read(image)
  const pixels = []
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 20; i++) {
      const r = [0, 0, 0]
      let count = 0
      for (let y = Math.floor((height * j) / 12); y < Math.floor((height * (j + 1)) / 12); y += 2) {
        for (let x = Math.floor((width * i) / 20); x < Math.floor((width * (i + 1)) / 20); x += 2) {
          for (let k = 0; k < 3; k++) r[k] += data[4 * (y * width + x) + k]
          count++
        }
      }
      pixels.push(...r.map((v) => Math.round(v / count)))
    }
  return pixels
}
