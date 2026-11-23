import * as T from 'three'
import { degrees, dimensions as d } from '../specifications/b4d'
import { add, bolt, box, cylinder, extrude, sleeve, teeth, tube } from '../geometry/shapes'
import { drivePath } from '../geometry/drive'
import type { Assembly } from './assembly'

import { pickup, pickupPipe } from './lubrication'

export function buildDistribution(a: Assembly) {
  const m = a.material
  const crankTeeth = 19
  const crankRadius = .0168
  const camRadius = 2 * crankRadius
  const wheels = [[0, 0, crankRadius], [d.camHeight, -d.camSeparation / 2, camRadius],
    [d.camHeight, d.camSeparation / 2, camRadius]] as [number, number, number][]
  const path = drivePath(wheels)
  const count = Math.round(path.length / (2 * Math.PI * crankRadius / crankTeeth))
  const pitch = path.length / count
  const linkShape = new T.Shape()
  linkShape.moveTo(-pitch * .30, -.003)
  linkShape.bezierCurveTo(-pitch * .68, -.003, -pitch * .68, .003, -pitch * .30, .003)
  linkShape.lineTo(pitch * .30, .003)
  linkShape.bezierCurveTo(pitch * .68, .003, pitch * .68, -.003, pitch * .30, -.003)
  linkShape.closePath()
  const plateGeometry = extrude(linkShape, .0012, .00023).rotateY(Math.PI / 2)
  const pinGeometry = new T.CylinderGeometry(.0019, .0019, .012, 9).rotateZ(Math.PI / 2)
  const plates = new T.InstancedMesh(plateGeometry, m.forged, count * 2)
  const pins = new T.InstancedMesh(pinGeometry, m.milled, count)
  // Colored assembly links are illustrative; the manufacturer's index marks vary by kit.
  const markedLinks = new Set([1, Math.round(count * .32), Math.round(count * .49)])
  for (let i = 0; i < count; i++) {
    const mark = new T.Color(markedLinks.has(i) ? 0xffb84d : 0xffffff)
    plates.setColorAt(i * 2, mark)
    plates.setColorAt(i * 2 + 1, mark)
  }
  plates.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pins.instanceMatrix.setUsage(T.DynamicDrawUsage)
  // The whole drive stays inside the viewport while the instance matrices move.
  plates.frustumCulled = pins.frustumCulled = false
  const pivot = new T.Object3D()
  const chain = a.add('chain', { offset: [-.067, 0, 0], pose: (_part, state) => {
    const travel = degrees(state.angle) * pitch * crankTeeth / (2 * Math.PI)
    for (let i = 0; i < count; i++) {
      path.position(i * pitch + travel, pivot, -.005)
      plates.setMatrixAt(i * 2, pivot.matrix)
      pivot.matrix.elements[12] = .005
      plates.setMatrixAt(i * 2 + 1, pivot.matrix)
      path.position((i + .5) * pitch + travel, pivot, 0)
      pins.setMatrixAt(i, pivot.matrix)
    }
    plates.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true
  } })
  chain.position.x = d.timingX
  chain.add(plates, pins)

  for (const [i, [y, z, radius]] of wheels.entries()) {
    const sprocket = a.add('sprocket', { index: i + 1, offset: [-.050, i ? .034 : -.039, 0],
      pose: (part, state) => { part.rotation.x = degrees(i ? state.camAngle : state.angle) } })
    sprocket.position.set(d.timingX, y, z)
    sleeve(sprocket, radius - .0015, radius * .62, .009, m.forged, 0, 0, 0, 'x')
    cylinder(sprocket, radius * .71, .012, m.iron, 0, 0, 0, 'x')
    teeth(sprocket, radius, i ? crankTeeth * 2 : crankTeeth, .007, m.milled)
    if (!i) bolt(sprocket, m.milled, -.009, 0, 0, 'x', .0085)
    if (!i) continue
    const phaser = a.add('phaser', { index: i, offset: [-.082, .052, z * .5], pose: (part, state, timing) => {
      part.rotation.x = degrees(state.camAngle + (z > 0 ? timing.intakePhase : timing.exhaustPhase) / 2)
    } })
    phaser.position.set(d.timingX - .011, y, z)
    sleeve(phaser, radius - .0036, radius * .81, .013, m.milled, 0, 0, 0, 'x')
    cylinder(phaser, radius * .812, .015, m.cast, 0, 0, 0, 'x')
    sleeve(phaser, radius * .60, radius * .49, .002, m.forged, -.008, 0, 0, 'x')
    bolt(phaser, m.milled, -.009, 0, 0, 'x', .008)
    for (let j = 0; j < 5; j++) {
      const theta = j * Math.PI * 2 / 5
      bolt(phaser, m.forged, -.009, Math.cos(theta) * radius * .69, Math.sin(theta) * radius * .69, 'x', .003)
    }
  }
  const guide = a.add('guide', { offset: [-.042, 0, 0] })
  for (const side of [-1, 1]) {
    const points = [[d.timingX, .027, side * .022], [d.timingX, .103, side * .039], [d.timingX, .208, side * .061]]
    tube(guide, points, .0051, m.plastic)
    tube(guide, points.map(([x, y, z]) => [x + .004, y, z + side * .005]), .0045, m.cast)
    for (const point of [points[0], points[2]]) bolt(guide, m.polish, ...point as [number, number, number], 'x', .004)
  }
  box(guide, .019, .029, .013, m.cast, d.timingX + .005, .106, -.048, .0035)
  cylinder(guide, .0055, .018, m.polish, d.timingX, .104, -.043, 'z')

  const jet = a.add('chainjet', { offset: [-.046, -.021, .006] })
  bolt(jet, m.milled, d.timingX + .021, .044, .023, 'x', .003)
  tube(jet, [[d.timingX + .016, .044, .023], [d.timingX + .006, .058, .023],
    [d.timingX + .002, .063, .029]], .0016, m.heat, 12)

  const cover = a.add('timingcover', { exterior: true, section: 'hide', offset: [-.099, .037, 0] })
  const outline = drivePath(wheels.map(([y, z, r]) => [y, z, r + .016])).hull
  const cavity = drivePath(wheels.map(([y, z, r]) => [y, z, r + .010])).hull
  const perimeter = new T.Shape(outline.map(p => new T.Vector2(-p.y, p.x)))
  perimeter.holes.push(new T.Path(cavity.map(p => new T.Vector2(-p.y, p.x)).reverse()))
  add(cover, extrude(perimeter, .041, .0012), m.cast, d.timingX - .026).rotation.y = Math.PI / 2
  const shape = new T.Shape(outline.map(p => new T.Vector2(-p.y, p.x)))
  add(cover, extrude(shape, .009, .003), m.cast, d.timingX - .036).rotation.y = Math.PI / 2
  for (const [y, z, radius] of wheels) {
    sleeve(cover, radius * .85, radius * .60, .005, m.milled, d.timingX - .038, y, z, 'x')
    for (const side of [-1, 1]) bolt(cover, m.polish, d.timingX - .040, y - .011, z + side * radius * .92, 'x')
  }
  for (const side of [-1, 1]) {
    tube(cover, [[-.202, .024, side * .019], [-.202, .099, side * .037], [-.202, .211, side * .055]], .0032, m.milled)
    cylinder(cover, .008, .025, m.cast, -.179, d.camHeight + .025, side * .050, 'y', 20)
    box(cover, .014, .013, .015, m.plastic, -.180, d.camHeight + .040, side * .050)
  }

  const gerotor = new T.Group()
  gerotor.position.set(-.187, 0, 0)
  const pump = a.add('oilpump', { offset: [-.075, -.049, 0], pose: (_, state) => {
    gerotor.rotation.x = degrees(state.angle)
  } })
  pump.add(gerotor)
  sleeve(gerotor, .0178, .0161, .011, m.forged, 0, 0, 0, 'x')
  sleeve(pump, .028, .0185, .017, m.cast, -.184, 0, 0, 'x')
  sleeve(pump, .018, .016, .012, m.milled, -.187, 0, 0, 'x')
  tube(pump, pickupPipe, .007, m.heat)
  cylinder(pump, .018, .008, m.forged, ...pickup)
  const regulator = a.add('oilregulator', { offset: [-.062, -.026, -.017] })
  cylinder(regulator, .0063, .021, m.cast, -.185, -.029, -.018, 'y', 20)
  bolt(regulator, m.milled, -.185, -.017, -.018, 'y', .005)
  tube(regulator, [[-.184, -.031, -.018], [-.190, -.021, -.027],
    [-.184, -.003, -.022]], .0035, m.cast, 14)

  const beltWheels = [[0, 0, .038], [.031, -.111, .023], [.110, -.079, .027]] as [number, number, number][]
  const beltPath = drivePath(beltWheels)
  const belt = a.add('belt', { exterior: true, section: 'hide', offset: [-.148, 0, 0] })
  const beltShape = new T.Shape(beltPath.hull.map(p => new T.Vector2(-p.y, p.x)))
  const inner = drivePath(beltWheels.map(([y, z, r]) => [y, z, r - .003])).hull
  beltShape.holes.push(new T.Path(inner.map(p => new T.Vector2(-p.y, p.x)).reverse()))
  add(belt, extrude(beltShape, .014, .0002), m.rubber, -.230).rotation.y = Math.PI / 2
  const marks = new T.InstancedMesh(new T.BoxGeometry(.013, .0015, .001), m.iron, 80)
  marks.frustumCulled = false
  belt.add(marks)
  // The belt is continuous. The raised ribs move along the same closed path.
  const beltPart = a.parts[a.parts.length - 1]
  beltPart.pose = (_, state) => {
    for (let i = 0; i < marks.count; i++) {
      beltPath.position(i / marks.count * beltPath.length + degrees(state.angle) * .038, pivot, -.223)
      marks.setMatrixAt(i, pivot.matrix)
    }
    marks.instanceMatrix.needsUpdate = true
  }
  for (const [i, [y, z, r]] of beltWheels.entries()) {
    const pulley = a.add('pulley', { index: i + 1, exterior: true, section: i ? 'solid' : 'hide', offset: [-.124, 0, 0],
      pose: (part, state) => { part.rotation.x = degrees(state.angle) * .038 / r } })
    pulley.position.set(-.223, y, z)
    cylinder(pulley, r - .0031, .018, m.iron, 0, 0, 0, 'x')
    for (const x of [-.011, -.007, -.003, .001, .005, .009]) sleeve(pulley, r - .0009, r - .008, .0012, m.forged, x, 0, 0, 'x')
    sleeve(pulley, r * .88, r * .74, .004, m.milled, -.011, 0, 0, 'x')
    for (let j = 0; j < (i ? 3 : 5); j++) {
      const theta = j * Math.PI * 2 / (i ? 3 : 5)
      bolt(pulley, m.milled, -.014, Math.sin(theta) * r * .53, Math.cos(theta) * r * .53, 'x', .0033)
    }
    bolt(pulley, m.polish, -.015, 0, 0, 'x', .006)
  }
}
