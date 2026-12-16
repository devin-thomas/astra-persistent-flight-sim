import { Box3, Vector3, type BufferGeometry, type Frustum } from 'three/webgpu'

// A coastal strip may occupy just the far edge of an otherwise visible tile.
// Bound consecutive triangles *after* shoreline subdivision. No assumption
// about grid spacing, winding, sparse indices or the side of the waterline.
const block = 96 * 3
export function spanBoxes(xyz: number[], index: number[], east: number, south: number) {
  const point = new Vector3()
  const spans: Box3[] = []
  for (let i = 0; i < index.length; i += block) {
    const box = new Box3()
    for (let k = i; k < Math.min(i + block, index.length); k++)
      box.expandByPoint(point.fromArray(xyz, 3 * index[k]))
    box.translate(point.set(east, 0, south)).expandByScalar(0.1)
    spans.push(box)
  }
  return spans
}

// Submit one contiguous interval, never a new buffer or an extra draw.
// Retain gaps: only a wholly rejected prefix or suffix can be trimmed.
// All bounds are absolute; only this scratch box crosses the floating origin.
export function drawWindow(
  geometry: BufferGeometry,
  spans: Box3[],
  frustum: Frustum,
  origin: Vector3,
  scratch: Box3,
) {
  let lo = 0,
    hi = spans.length
  while (lo < hi && !frustum.intersectsBox(scratch.copy(spans[lo]).translate(origin))) lo++
  while (lo < hi && !frustum.intersectsBox(scratch.copy(spans[hi - 1]).translate(origin))) hi--
  const count = geometry.index!.count
  const start = Math.min(lo * block, count)
  geometry.setDrawRange(start, Math.min(hi * block, count) - start)
  return hi > lo
}
