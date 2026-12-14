import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { livery, type Finish } from './optics.ts'
export type XYZ = [number, number, number]
export function piece(
  parent: T.Object3D,
  geometry: T.BufferGeometry,
  colour: string,
  finish: Finish,
  at: XYZ = [0, 0, 0],
) {
  const m = new T.Mesh(geometry, livery(colour, finish))
  m.position.set(...at)
  m.castShadow = m.receiveShadow = true
  parent.add(m)
  return m
}
export const block = (p: T.Object3D, c: string, f: Finish, at: XYZ, size: XYZ) =>
  piece(p, new T.BoxGeometry(...size), c, f, at)
export function brace(p: T.Object3D, c: string, f: Finish, a: XYZ, b: XYZ, r: number, end = r, sides = 10) {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    axis = w.clone().sub(v)
  const m = piece(p, new T.CylinderGeometry(end, r, axis.length(), sides), c, f)
  m.position.lerpVectors(v, w, 0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
  return m
}
export function arc(p: T.Object3D, c: string, f: Finish, points: XYZ[], r: number, coarse = false) {
  return piece(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((q) => new T.Vector3(...q))),
      Math.max(coarse ? 6 : 10, Math.round(points.length * (coarse ? 0.62 : 1.08))),
      r,
      coarse ? 4 : 6,
    ),
    c,
    f,
  )
}
export function oval(p: T.Object3D, c: string, f: Finish, at: XYZ, scale: XYZ, segments = 20) {
  const m = piece(p, new T.SphereGeometry(1, segments, Math.max(4, Math.floor(segments * 0.55))), c, f, at)
  m.scale.set(...scale)
  return m
}
// Collapse only rigid pieces, in their parent's own coordinates. Keep hinges,
// texture-bearing parts and glass in their own groups. Bake the sRGB-decoded
// paint into linear vertex colour so recolouring doesn't create new draws.
export function weld(root: T.Group) {
  const bins = new Map<
    string,
    { m: T.MeshStandardMaterial; cast: boolean; receive: boolean; items: T.BufferGeometry[] }
  >()
  const old: T.Mesh[] = []
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  root.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o instanceof T.InstancedMesh ||
      !(o.material instanceof T.MeshStandardMaterial) ||
      o.material.map ||
      o.material.transparent ||
      o.userData.unbatched
    )
      return
    const mat = o.material
    const key = [mat.roughness, mat.metalness, mat.side, mat.flatShading, o.castShadow, o.receiveShadow].join(
      '/',
    )
    if (!bins.has(key)) {
      const m = mat.clone()
      m.color.set(0xffffff)
      m.vertexColors = true
      bins.set(key, { m, cast: o.castShadow, receive: o.receiveShadow, items: [] })
    }
    const geom = o.geometry.clone()
    geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    if (!geom.hasAttribute('normal')) geom.computeVertexNormals()
    for (const name of Object.keys(geom.attributes))
      if (!['position', 'normal', 'color'].includes(name)) geom.deleteAttribute(name)
    const n = geom.attributes.position.count
    if (!geom.index) geom.setIndex(Array.from({ length: n }, (_, i) => i))
    const c = geom.getAttribute('color')
    const colors = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) {
      colors[3 * i] = mat.color.r * (c ? c.getX(i) : 1)
      colors[3 * i + 1] = mat.color.g * (c ? c.getY(i) : 1)
      colors[3 * i + 2] = mat.color.b * (c ? c.getZ(i) : 1)
    }
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    bins.get(key)!.items.push(geom)
    old.push(o)
  })
  for (const mesh of old) {
    mesh.removeFromParent()
    mesh.geometry.dispose()
    ;(mesh.material as T.Material).dispose()
  }
  for (const { m, cast, receive, items } of bins.values()) {
    const merged = mergeGeometries(items)
    if (!merged) throw Error('Rigid part has incompatible vertex data')
    const mesh = new T.Mesh(merged, m)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    root.add(mesh)
    for (const g of items) g.dispose()
  }
  return root
}
