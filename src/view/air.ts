import { billows } from './billows.ts'
import * as T from 'three/webgpu'
import { texture, vec2 } from 'three/tsl'
import type { World } from '../engine/world.ts'
import type { Density } from './scenery.ts'
import { lightRig } from './sky.ts'
import { clamp } from '../engine/random.ts'

export function air(w: World, density: Density) {
  const group = new T.Group()
  const economy = density.resolution < 100
  const rig = lightRig(w, economy, density.resolution > 160)
  group.name = 'authored atmosphere'
  group.userData.ownedTextures = [rig.field, rig.cover, rig.weather]
  const skyMaterial = new T.MeshBasicNodeMaterial({ side: T.BackSide, fog: false, depthWrite: false })
  skyMaterial.colorNode = rig.skyOutput
  const sky = new T.Mesh(new T.SphereGeometry(28500, 32, 20), skyMaterial)
  sky.name = 'sky and layered clouds'
  // Opaque surfaces occlude this pass before the sky shader runs.
  sky.renderOrder = 20
  sky.frustumCulled = false
  const clouds = billows(w, rig, density.clouds)
  group.add(clouds.body)
  const key = new T.DirectionalLight(rig.state.direct, 3.05)
  key.name = 'sun'
  const fill = new T.HemisphereLight('#d7e7fa', '#9b8d7a', 0.74)
  group.add(key, key.target, sky, fill)
  // Keep the same metres per texel, including on the folded glider. Cut
  // empty apron beyond a 22.5 m square (Economy) or 33.75 m (Balanced)
  // instead of changing display resolution or removing caster geometry.
  const shade = density.resolution > 160 ? 2048 : economy ? 320 : 640
  key.shadow.mapSize.set(shade, shade)
  key.shadow.camera.near = 0.5
  key.shadow.camera.far = 385
  key.shadow.bias = -0.000075
  key.shadow.normalBias = 0.022
  key.shadow.radius = 1.24
  key.castShadow = true
  // PCF compares against linear-filtered depth taps on both renderer paths.
  // A fixed light-space footprint avoids screen-space noise as the camera moves.
  // Use one hardware compare on the narrow map and two on the middle map. Keep
  // the five-point disk only where the receivers have the projected size.
  if (shade <= 1024) {
    const filterNode = ({
      depthTexture,
      shadowCoord: p,
    }: {
      depthTexture: T.DepthTexture
      shadowCoord: T.Node<'vec3'>
    }) => {
      if (economy) return texture(depthTexture, p.xy).compare(p.z)
      const d = vec2(0.46 / shade, 0.38 / shade)
      const a = texture(depthTexture, p.xy.sub(d)).compare(p.z)
      const b = texture(depthTexture, p.xy.add(d)).compare(p.z)
      return a.add(b).mul(0.5)
    }
    // The pinned ShadowNode implements this hook on LightShadow, but
    // @types/three does not include it in the LightShadow signature.
    Object.assign(key.shadow, { filterNode })
  }
  const right = new T.Vector3(),
    up = new T.Vector3(),
    centre = new T.Vector3()
  function animate(
    camera: T.Camera,
    t: number,
    storm = 0,
    focus = new T.Vector3(),
    agl = 0,
    east = 5.8,
    north = 2.3,
  ) {
    sky.position.copy(camera.position)
    rig.update(t, storm, Math.min(15100, Math.max(6580, density.range - 1750)), east, north)
    clouds.update(camera)
    const { sun } = rig.state
    const half = economy ? 11.25 : shade === 640 ? 16.875 : 27
    // Snap in light space, including the whole-metre origin offset. A
    // handoff changes the local transform, not the projected shadow grid.
    right.crossVectors(T.Object3D.DEFAULT_UP, sun).normalize()
    up.crossVectors(sun, right).normalize()
    const texel = (half * 2) / shade
    centre.copy(focus).add(w.origin)
    for (const axis of [right, up]) {
      const n = centre.dot(axis)
      centre.addScaledVector(axis, Math.round(n / texel) * texel - n)
    }
    key.target.position.copy(centre).sub(w.origin)
    key.position.copy(key.target.position).addScaledVector(sun, 112)
    const c = key.shadow.camera
    if (c.right !== half) {
      c.left = c.bottom = -half
      c.top = c.right = half
      c.updateProjectionMatrix()
    }
    const occlusion = rig.atFocus(focus, t, east, north)
    key.intensity = occlusion * (w.config.kind === 'dream' ? 2.75 : 3.02) * (1 - storm * 0.84)
    key.shadow.intensity = clamp(occlusion * (0.865 - storm * 0.48), 0, 1)
    key.shadow.normalBias = texel * 0.52
  }
  return { group, rig, key, sky, animate }
}
