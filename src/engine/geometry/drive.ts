import * as T from 'three'
import { wrap } from '../specifications/b4d'

type Wheel = [y: number, z: number, radius: number]

export function drivePath(wheels: Wheel[]) {
  const points = wheels.flatMap(([y, z, radius]) => Array.from({ length: 64 }, (_, i) => {
    const angle = i * Math.PI / 32
    return new T.Vector2(y + radius * Math.cos(angle), z + radius * Math.sin(angle))
  })).sort((a, b) => a.x - b.x || a.y - b.y)
  const halfHull = (list: T.Vector2[]) => {
    const hull: T.Vector2[] = []
    for (const p of list) {
      while (hull.length > 1) {
        const last = hull[hull.length - 1], prev = hull[hull.length - 2]
        if ((last.x - prev.x) * (p.y - prev.y) - (last.y - prev.y) * (p.x - prev.x) > 0) break
        hull.pop()
      }
      hull.push(p)
    }
    return hull.slice(0, -1)
  }
  const hull = [...halfHull(points), ...halfHull(points.reverse())]
  const lengths = [0]
  for (const [i, p] of hull.entries()) lengths.push(lengths[i] + p.distanceTo(hull[(i + 1) % hull.length]))
  const length = lengths[lengths.length - 1]
  return {
    hull, length,
    position(distance: number, output: T.Object3D, x: number) {
      const at = wrap(distance, length)
      const i = lengths.findIndex(value => value > at) - 1
      const begin = hull[i], end = hull[(i + 1) % hull.length]
      const t = (at - lengths[i]) / (lengths[i + 1] - lengths[i])
      output.position.set(x, T.MathUtils.lerp(begin.x, end.x, t), T.MathUtils.lerp(begin.y, end.y, t))
      output.rotation.x = Math.atan2(begin.x - end.x, end.y - begin.y)
      output.updateMatrix()
    },
  }
}
