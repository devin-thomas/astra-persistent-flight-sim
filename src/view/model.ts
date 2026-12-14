export { originalCraft as aircraftModel } from './airframe.ts'

import * as T from 'three/webgpu'

type Triple = [number, number, number]
export function mesh(
  group: T.Object3D,
  geometry: T.BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
  light = false,
) {
  const material = light
    ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.04, flatShading: true })
  const object = new T.Mesh(geometry, material)
  object.position.set(x, y, z)
  group.add(object)
  return object
}
export function box(
  group: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  light = false,
) {
  return mesh(group, new T.BoxGeometry(w, h, d), color, x, y, z, light)
}
export function ball(
  group: T.Object3D,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const obj = mesh(group, new T.SphereGeometry(1, 18, 12), color, x, y, z)
  obj.scale.set(w, h, d)
  return obj
}
export function rod(group: T.Object3D, color: string, a: Triple, b: Triple, r: number) {
  const va = new T.Vector3(...a),
    vb = new T.Vector3(...b),
    v = vb.clone().sub(va)
  const m = mesh(group, new T.CylinderGeometry(r, r, v.length(), 8), color)
  m.position.lerpVectors(va, vb, 0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
