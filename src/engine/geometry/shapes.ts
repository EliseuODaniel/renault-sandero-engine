import * as T from 'three'

export const vector = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const UP = vector(0, 1, 0)
const cache = new Map<string, T.BufferGeometry>()

function reusable(key: string, create: () => T.BufferGeometry) {
  let geometry = cache.get(key)
  if (!geometry) {
    geometry = create()
    cache.set(key, geometry)
  }
  return geometry
}
export function clearShapeCache() {
  for (const geometry of cache.values()) geometry.dispose()
  cache.clear()
}

export function add(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

export function roundRect(w: number, h: number, r: number) {
  const x = -w / 2, y = -h / 2
  const shape = new T.Shape()
  shape.moveTo(x + r, y)
  shape.lineTo(-x - r, y)
  shape.quadraticCurveTo(-x, y, -x, y + r)
  shape.lineTo(-x, -y - r)
  shape.quadraticCurveTo(-x, -y, -x - r, -y)
  shape.lineTo(x + r, -y)
  shape.quadraticCurveTo(x, -y, x, -y - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}
export function hole(shape: T.Shape, x: number, y: number, radius: number) {
  const path = new T.Path()
  path.absarc(x, y, radius, 0, Math.PI * 2, true)
  shape.holes.push(path)
}
export function extrude(shape: T.Shape, depth: number, bevel = 0, curveSegments = 16) {
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0,
    bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments })
}

export function housing(parent: T.Object3D, shape: T.Shape, height: number, material: T.Material,
  x: number, y: number, z: number, bevel = .001) {
  const mesh = add(parent, extrude(shape, height, bevel), material, x, y, z)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
export function box(parent: T.Object3D, w: number, h: number, d: number, material: T.Material,
  x = 0, y = 0, z = 0, radius = .002) {
  const r = Math.min(w / 3, d / 3, h / 3, radius)
  const geo = reusable(`box:${w},${h},${d},${r}`, () => {
    const geometry = extrude(roundRect(w - r, d - r, r), h - r, r / 2, 5)
    return geometry.rotateX(-Math.PI / 2).translate(0, -(h - r) / 2, 0)
  })
  return add(parent, geo, material, x, y, z)
}
export function cylinder(parent: T.Object3D, r: number, h: number, material: T.Material,
  x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y', segments = 32, tipRadius = r) {
  const geo = reusable(`cyl:${r},${h},${segments},${tipRadius}`, () => new T.CylinderGeometry(tipRadius, r, h, segments))
  const mesh = add(parent, geo, material, x, y, z)
  if (axis === 'x') mesh.rotation.z = -Math.PI / 2
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  return mesh
}
export function revolve(parent: T.Object3D, profile: number[][], material: T.Material, x = 0, y = 0, z = 0,
  start = 0, arc = Math.PI * 2) {
  const geo = reusable(`lathe:${JSON.stringify(profile)},${start},${arc}`, () =>
    new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 64, start, arc))
  return add(parent, geo, material, x, y, z)
}

export function sleeve(parent: T.Object3D, outside: number, inside: number, h: number, material: T.Material,
  x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y') {
  const mesh = revolve(parent, [[inside, -h / 2], [outside, -h / 2], [outside, h / 2], [inside, h / 2], [inside, -h / 2]], material, x, y, z)
  if (axis === 'x') mesh.rotation.z = -Math.PI / 2
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  return mesh
}
export function tube(parent: T.Object3D, points: number[][], radius: number, material: T.Material, segments = 28) {
  const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => vector(x, y, z)))
  return add(parent, new T.TubeGeometry(path, segments, radius, 12), material)
}
export function bolt(parent: T.Object3D, material: T.Material, x: number, y: number, z: number,
  axis: 'x' | 'y' | 'z' = 'y', size = .004) {
  cylinder(parent, size * 1.28, size * .23, material, x, y, z, axis, 16)
  const d = size * .38
  cylinder(parent, size, size * .62, material, x + (axis === 'x' ? d : 0), y + (axis === 'y' ? d : 0), z + (axis === 'z' ? d : 0), axis, 6)
}

export function teeth(parent: T.Object3D, radius: number, count: number, width: number, material: T.Material) {
  const geometry = new T.BoxGeometry(width, radius * Math.PI / count * 1.03, .004)
  const instances = new T.InstancedMesh(geometry, material, count)
  const pose = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const theta = i * Math.PI * 2 / count
    pose.position.set(0, Math.sin(theta) * radius, Math.cos(theta) * radius)
    pose.rotation.x = -theta
    pose.updateMatrix()
    instances.setMatrixAt(i, pose.matrix)
  }
  instances.castShadow = true
  instances.receiveShadow = true
  parent.add(instances)
  return instances
}

export function print(text: string, width: number, height: number, parent: T.Object3D,
  x: number, y: number, z: number, face: 'top' | 'front', color = '#c0c4c8') {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.font = 'bold 74px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 256, 68, 498)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const material = new T.MeshStandardMaterial({ map: texture, transparent: true, roughness: .5, depthWrite: false })
  const mesh = add(parent, new T.PlaneGeometry(width, height), material, x, y, z)
  if (face === 'top') mesh.rotation.x = -Math.PI / 2
  mesh.castShadow = false
  return mesh
}
