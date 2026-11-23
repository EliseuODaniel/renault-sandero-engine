import * as T from 'three'
import { batteryCables } from '../../engine/components/vehicle'

const curve = (nodes: number[][]) => new T.CatmullRomCurve3(nodes.map(([x,y,z]) => new T.Vector3(x,y,z)))

export function createCurrent(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Corrente convencional'
  scene.add(group)
  const negative = batteryCables.ground[0]
  const ground = batteryCables.ground.at(-1)!
  const positive = batteryCables.starter[0]
  const motor = batteryCables.starter.at(-1)!
  const generator = batteryCables.alternator.at(-1)!
  const groundReturn = [...batteryCables.ground].reverse()
  // Follow the real meshes along the cables. Inside the load, battery and
  // metal ground path, show equivalent connections rather than invented wires.
  const segments = [
    { charge:false, points:batteryCables.starter, color:0xffbe57 },
    { charge:false, points:[motor, [motor[0], 0, motor[2]], ground], color:0x73d7ff },
    { charge:false, points:groundReturn, color:0x73d7ff },
    { charge:true, points:[...batteryCables.alternator].reverse(), color:0xffbe57 },
    { charge:true, points:[positive, [-.46,.23,-.09], negative], color:0xffbe57 },
    { charge:true, points:batteryCables.ground, color:0x73d7ff },
    { charge:true, points:[ground,[0,.025,-.10],generator], color:0x73d7ff },
  ]
  const point = new T.Vector3()
  const paths = segments.map(({points, charge, color}) => {
    const path = curve(points)
    const length = path.getLength()
    const count = Math.max(2,Math.ceil(length/.055))
    const positions = new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
    const dots = new T.Points(new T.BufferGeometry().setAttribute('position',positions),
      new T.PointsMaterial({color, size:.012, depthTest:false, depthWrite:false, transparent:true}))
    dots.frustumCulled = false
    dots.renderOrder = 12
    const guide = new T.Line(new T.BufferGeometry().setFromPoints(path.getPoints(60)),
      new T.LineBasicMaterial({color,transparent:true,opacity:.6,depthTest:false,depthWrite:false}))
    guide.renderOrder = 11
    group.add(dots,guide)
    return { path, length, count, positions, dots, guide, charge }
  })
  return (mode: 'charge' | 'start' | undefined, angle: number) => {
    group.visible = !!mode
    if (!mode) return
    for (const p of paths) {
      p.guide.visible = p.dots.visible = p.charge === (mode === 'charge')
      if (!p.dots.visible) continue
      for (let i=0;i<p.count;i++) {
        p.path.getPointAt((i/p.count + angle*.0012/p.length)%1,point)
        p.positions.setXYZ(i,point.x,point.y,point.z)
      }
      p.positions.needsUpdate = true
    }
  }
}
