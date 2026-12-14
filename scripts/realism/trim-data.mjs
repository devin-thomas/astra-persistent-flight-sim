// Assemble original linear trim in memory. The conventional chain and the
// native BC1 chain start from identical bytes. The green seam and white
// rectangle are useful sentinels for block damage and incomplete gutters.
import {
  write,
  read,
  createDefaultContainer,
  VK_FORMAT_BC1_RGBA_UNORM_BLOCK,
  KHR_DF_TRANSFER_LINEAR,
  KHR_DF_PRIMARIES_BT709,
} from 'three/addons/libs/ktx-parse.module.js'
import * as T from 'three/webgpu'
import { KTX2Exporter } from 'three/addons/exporters/KTX2Exporter.js'
import { PNG } from 'pngjs'
export function atlas(size) {
  const pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = Math.min(59, Math.max(4, ((x * 128) / size) % 64)),
        v = Math.min(59, Math.max(4, ((y * 128) / size) % 64))
      const panel = Math.floor((x * 2) / size) + 2 * Math.floor((y * 2) / size)
      let colour = [
        [129, 47, 36],
        [31, 35, 42],
        [108, 116, 127],
        [45, 69, 76],
      ][panel]
      const metal = Math.abs(v - 32) < 1.4
      const white = (u > 16 && u < 21 && v > 11 && v < 26) || (u > 13 && u < 25 && v > 19 && v < 21)
      const rivet = Math.hypot(u - 9, v - 36) < 1.8 || Math.hypot(u - 53, v - 36) < 1.8
      if (metal) colour = [9, 19, 16]
      if (rivet) colour = [139, 156, 177]
      if (white) colour = [230, 235, 228]
      pixels.set([...colour, 255], (y * size + x) * 4)
    }
  return pixels
}
function halve(src, n) {
  const dst = new Uint8Array(n * n)
  for (let y = 0; y < n / 2; y++)
    for (let x = 0; x < n / 2; x++)
      for (let c = 0; c < 4; c++) {
        const k = 4 * (y * 2 * n + 2 * x) + c
        dst[4 * ((y * n) / 2 + x) + c] = Math.round(
          (src[k] + src[k + 4] + src[k + 4 * n] + src[k + 4 * n + 4]) / 4,
        )
      }
  return dst
}
function rgb565(r, g, b) {
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3)
}
function unpack(v) {
  return [(((v >> 11) & 31) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31]
}
const mix = (a, b, t) => a.map((v, i) => (1 - t) * v + t * b[i])
function bc1(rgba, n) {
  const size = Math.ceil(n / 4)
  const bytes = new Uint8Array(size * size * 8),
    d = new DataView(bytes.buffer)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const block = []
      for (let k = 0; k < 16; k++) {
        const i = 4 * (Math.min(n - 1, 4 * y + (k >> 2)) * n + Math.min(n - 1, 4 * x + (k & 3)))
        block.push([rgba[i], rgba[i + 1], rgba[i + 2]])
      }
      const quantized = block.map((p) => rgb565(...p))
      let high = Math.max(...quantized),
        low = Math.min(...quantized)
      if (high === low) {
        if (high < 65535) high++
        else low--
      }
      const palette = [unpack(high), unpack(low)]
      palette.push(mix(...palette, 1 / 3), mix(...palette, 2 / 3))
      let indices = 0
      for (let i = 0; i < 16; i++) {
        const costs = palette.map((p) => p.reduce((a, t, j) => a + (t - block[i][j]) ** 2, 0))
        indices |= costs.indexOf(Math.min(...costs)) << (2 * i)
      }
      const off = 8 * (size * y + x)
      d.setUint16(off, high, true)
      d.setUint16(off + 2, low, true)
      d.setUint32(off + 4, indices >>> 0, true)
    }
  return bytes
}
export async function make() {
  const width = 128,
    base = atlas(width)
  const t = new T.DataTexture(base, width, width)
  const linear = read(await new KTX2Exporter().parse(t))
  t.dispose()
  const compressed = createDefaultContainer()
  Object.assign(compressed, {
    vkFormat: VK_FORMAT_BC1_RGBA_UNORM_BLOCK,
    typeSize: 1,
    pixelWidth: width,
    pixelHeight: width,
  })
  const desc = compressed.dataFormatDescriptor[0]
  Object.assign(desc, {
    colorModel: 128,
    colorPrimaries: KHR_DF_PRIMARIES_BT709,
    transferFunction: KHR_DF_TRANSFER_LINEAR,
    texelBlockDimension: [3, 3, 0, 0],
    bytesPlane: [8, 0, 0, 0, 0, 0, 0, 0],
    samples: [
      {
        channelType: 1,
        bitOffset: 0,
        bitLength: 63,
        samplePosition: [0, 0, 0, 0],
        sampleLower: 0,
        sampleUpper: 0xffffffff,
      },
    ],
  })
  const files = {},
    stats = {}
  for (const [name, container] of [
    ['rgba', linear],
    ['bc1', compressed],
  ]) {
    container.levels = []
    let pixels = base
    for (let n = width; n > 0; n >>= 1) {
      const data = name === 'bc1' ? bc1(pixels, n) : pixels
      container.levels.push({ levelData: data, uncompressedByteLength: data.byteLength })
      if (n > 1) pixels = halve(pixels, n)
    }
    container.levelCount = container.levels.length
    const result = write(container)
    files['/fixtures/' + name + '.ktx2'] = Buffer.from(result)
    stats[name] = {
      container: result.byteLength,
      format: container.vkFormat,
      levels: container.levels.map((m) => m.levelData.byteLength),
      texturePayload: container.levels.reduce((s, l) => s + l.levelData.byteLength, 0),
    }
  }
  const png = PNG.sync.write({ width, height: width, data: Buffer.from(base) })
  files['/fixtures/trim.png'] = png
  return { files, stats: { ...stats, png: png.length } }
}
