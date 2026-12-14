// App-owned memory model. Counts live source/target storage, not driver internals,
// invisible swapchain copies, allocator slack, compositor or GPU process totals.
export const MiB = 1048576
export function imageBytes(w, h, bytes, levels = 1, layers = 1, samples = 1, block = 1) {
  let n = 0
  for (let i = 0; i < levels; i++) {
    n += Math.ceil(w / block) * Math.ceil(h / block) * bytes * layers * samples
    w = Math.max(1, w >> 1)
    h = Math.max(1, h >> 1)
  }
  return n
}
export function footprint(views) {
  const allocated = new Set(),
    owners = {},
    targets = []
  let materials = 0,
    geometries = 0,
    textures = 0,
    bytes = 0,
    meshes = 0
  const once = (resource, owner, length = 0) => {
    if (!resource || allocated.has(resource)) return false
    allocated.add(resource)
    bytes += length
    owners[owner] = (owners[owner] || 0) + length
    return true
  }
  const texture = (t, owner) => {
    if (!t?.isTexture || t.isRenderTargetTexture) return
    const image = t.image
    if (!image) return
    const width = image.width || 1,
      height = image.height || 1
    const levels = t.generateMipmaps ? 1 + Math.floor(Math.log2(Math.max(width, height))) : 1
    const bpp = image.data?.byteLength / (width * height) || 4
    const size = imageBytes(width, height, bpp, levels)
    if (once(t, owner, size)) {
      targets.push({
        owner,
        name: t.name || 'texture',
        width,
        height,
        levels,
        bytes: size,
        bpp,
        samples: 1,
        layers: 1,
        format: t.format,
        type: t.type,
      })
      textures++
    }
  }
  for (const [i, v] of views.entries()) {
    const walk = (o, base) => {
      const owner = (i ? 'incoming:' : 'view:') + base
      if (o.isMesh) meshes++
      const g = o.geometry
      if (g && once(g, owner)) {
        geometries++
        for (const attr of [g.index, ...Object.values(g.attributes)])
          if (attr?.array) once(attr.array.buffer, owner, attr.array.buffer.byteLength)
      }
      for (const attr of [o.instanceColor, o.instanceMatrix])
        if (attr) once(attr.array.buffer, owner, attr.array.buffer.byteLength)
      for (const mat of Array.isArray(o.material) ? o.material : [o.material])
        if (mat && once(mat, owner)) {
          materials++
          for (const t of Object.values(mat)) if (t?.isTexture) texture(t, owner)
        }
      for (const t of o.userData?.ownedTextures ?? []) texture(t, owner)
      const sh = o.shadow
      if (o.castShadow && sh && once(sh, owner)) {
        const { x: width, y: height } = sh.mapSize
        // Count color + depth even if this backend internally elides the color attachment.
        const cost = imageBytes(width, height, 8)
        once({ shadow: true }, owner, cost)
        targets.push({
          owner,
          name: 'direct shadow upper bound',
          width,
          height,
          levels: 1,
          bytes: cost,
          bpp: 8,
          samples: 1,
          layers: 1,
          format: 'RGBA8+D32',
        })
      }
    }
    for (const child of v.scene.children) {
      const key =
        child === v.world
          ? 'field'
          : child === v.terrain.group
            ? 'landscape'
            : child === v.plane.body
              ? 'aircraft'
              : child === v.camera
                ? 'seat'
                : 'environment'
      child.traverse((o) => walk(o, key))
    }
    texture(v.scene.environment, 'environment')
  }
  return { materials, geometries, textures, meshes, bytes, owners, targets }
}
export function outputCost(g) {
  const { width, height } = g.canvas
  const type = g.renderer.getOutputBufferType?.() ?? g.renderer._outputBufferType
  const samples = g.renderer.samples || 1
  const bpp = type === 1016 ? 8 : type === 1015 ? 16 : 4
  const targets = [
    ['linear draw', bpp, samples],
    ['depth upper bound', 4, samples],
    ['SDR canvas', 4, 1],
  ]
  if (samples > 1) targets.push(['resolved linear', bpp, 1])
  return {
    width,
    height,
    samples,
    type,
    targets: targets.map(([owner, bpp, samples]) => ({
      owner,
      bpp,
      samples,
      layers: 1,
      levels: 1,
      bytes: imageBytes(width, height, bpp, 1, 1, samples),
    })),
  }
}
