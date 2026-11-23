import * as T from 'three'
import { oilRoutes, oilStages, type OilStage } from '../../engine/components/lubrication'

export function createLubrication(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Circuito de lubrificação'
  scene.add(group)
  // A shallow pool gives the suction and gravity-return paths a visible endpoint.
  const reservoir = new T.Mesh(new T.BoxGeometry(.245, .013, .100),
    new T.MeshBasicMaterial({ color: 0xba791c, transparent: true, opacity: .62, depthWrite: false }))
  reservoir.name = 'Óleo no fundo do cárter'
  reservoir.position.set(0, -.103, -.005)
  group.add(reservoir)
  const sample = new T.Vector3()
  const arrowHead = new T.ConeGeometry(.0055, .018, 12)
  const up = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()
  const paths = oilRoutes.map(({ stage, points }) => {
    const curve = new T.CurvePath<T.Vector3>()
    const vertices = points.map(p => new T.Vector3(...p))
    for (let i = 1; i < vertices.length; i++) curve.add(new T.LineCurve3(vertices[i - 1], vertices[i]))
    const color = oilStages[stage].color
    const guide = new T.Line(new T.BufferGeometry().setFromPoints(vertices),
      new T.LineBasicMaterial({ color, transparent: true, opacity: .42, depthTest: false, depthWrite: false }))
    const length = curve.getLength()
    const count = Math.max(2, Math.ceil(length / .026))
    const positions = new T.BufferAttribute(new Float32Array(3 * count), 3).setUsage(T.DynamicDrawUsage)
    const drops = new T.Points(new T.BufferGeometry().setAttribute('position', positions),
      new T.PointsMaterial({ color, size: stage === 'suction' ? .007 : .004, transparent: true, depthTest: false, depthWrite: false }))
    drops.frustumCulled = false
    drops.renderOrder = 9
    guide.renderOrder = 8
    const arrow = new T.Mesh(arrowHead, new T.MeshBasicMaterial({ color, transparent: true, depthTest: false, depthWrite: false }))
    arrow.renderOrder = 10
    group.add(guide, drops, arrow)
    return { stage, curve, positions, length, count, guide, drops, arrow }
  })
  return (visible: boolean, angle: number, selection: OilStage | 'all', highlight: boolean) => {
    group.visible = visible
    if (!visible) return
    for (const p of paths) {
      p.guide.visible = p.drops.visible = selection === 'all' || selection === p.stage
      p.arrow.visible = highlight && p.guide.visible
      if (!p.drops.visible) continue
      p.guide.material.opacity = highlight ? .85 : .42
      p.drops.material.size = highlight ? .009 : p.stage === 'suction' ? .007 : .004
      if (highlight) {
        const progress = (angle * .00032 / p.length + .5) % 1
        p.curve.getPoint(progress, p.arrow.position)
        p.curve.getTangent(progress, tangent)
        p.arrow.quaternion.setFromUnitVectors(up, tangent)
      }
      for (let i = 0; i < p.count; i++) {
        p.curve.getPoint((i / p.count + angle * .00032 / p.length) % 1, sample)
        p.positions.setXYZ(i, sample.x, sample.y, sample.z)
      }
      p.positions.needsUpdate = true
    }
  }
}
