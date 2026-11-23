import * as T from 'three'
import { cylinderIds, cylinderX, deck, degrees, dimensions as d, flywheelMount, pistonDimensions as p, rodDimensions as r, specification } from '../specifications/b4d'
import type { EngineState } from '../kinematics/mechanism'
import { firingAngle } from '../timing/cycle'
import { add, bolt, box, cylinder, extrude, hole, housing, revolve, roundRect, sleeve, teeth, tube, UP } from '../geometry/shapes'
import type { Assembly } from './assembly'

const bore = specification.bore / 2
import { mainBearingPositions as journals } from './lubrication'
const skirtY = -.059
const linerBottom = .066
const linerLength = deck - .004 - linerBottom
const linerMiddle = linerBottom + linerLength / 2
const wristRadius = p.pinDiameter / 2
const crankpinRadius = r.crankpin / 2
const mainRadius = r.mainJournal / 2
const pistonRadius = p.diameter / 2

export function borePlate(width: number, depth: number, corners: number, radius: number) {
  const shape = roundRect(width, depth, corners)
  for (const id of cylinderIds) hole(shape, cylinderX(id), 0, radius)
  return shape
}

export function buildLower(a: Assembly) {
  const m = a.material
  const block = a.add('block', { exterior: true, section: 'clip' })
  housing(block, borePlate(.299, .123, .017, bore + .004), deck - .075, m.cast, 0, .067, 0, .002)
  housing(block, borePlate(.307, .135, .018, bore + .001), .008, m.milled, 0, deck - .008, 0, .0008)
  const skirt = roundRect(.309, .147, .025)
  const cavity = roundRect(.278, .123, .018)
  skirt.holes.push(new T.Path(cavity.getPoints().reverse()))
  housing(block, skirt, .126, m.cast, 0, skirtY, 0, .003)
  for (const z of [-.075, .075]) {
    for (const x of [-.140, -.112, -.071, -.044, 0, .044, .071, .112, .140]) {
      box(block, .008, .10, .016, m.cast, x, .016, z, .003).rotation.z = x * .9
    }
    for (const y of [-.043, -.023, .045, .096, .168]) box(block, .286, .006, .015, m.cast, 0, y, z * .89)
  }
  const wall = a.add('block', { qualifier: 'seção', section: 'cap' })
  for (const [x, w] of [[-.141, .022], [-.0455, .014], [.0455, .014], [.141, .022]]) {
    box(wall, w, .129, .002, m.section, x, .132, .0038, .0002)
  }
  for (const x of [-.146, .146]) box(wall, .014, .124, .002, m.section, x, .004, .0038, .0002)
  const bolts = a.add('fasteners', { qualifier: 'bloco', section: 'clip', exterior: true, offset: [0, .036, .036] })
  for (const x of journals) {
    for (const z of [-.051, .051]) {
      cylinder(block, .010, .109, m.cast, x, .133, z, 'y', 16)
      bolt(bolts, m.forged, x, deck - .006, z, 'y', .0047)
    }
  }

  const gasket = a.add('gasket', { exterior: true, section: 'clip', offset: [0, .039, 0] })
  housing(gasket, borePlate(.309, .135, .013, bore + .0007), .0015, m.heat, 0, deck, 0, .00025)

  const lowerCase = a.add('bedplate', { exterior: true, section: 'clip', offset: [0, -.039, 0] })
  const lowerRim = roundRect(.315, .149, .020)
  lowerRim.holes.push(new T.Path(roundRect(.270, .111, .016).getPoints().reverse()))
  housing(lowerCase, lowerRim, .017, m.cast, 0, -.075, 0, .0025)
  for (const x of journals) box(lowerCase, .018, .015, .123, m.cast, x, -.069, 0, .0034)

  const sump = a.add('sump', { exterior: true, section: 'clip', offset: [0, -.078, 0] })
  const lip = roundRect(.319, .151, .021)
  lip.holes.push(new T.Path(roundRect(.275, .112, .016).getPoints().reverse()))
  housing(sump, lip, .008, m.milled, 0, -.070, 0, .0018)
  for (let j = 0; j < 3; j++) {
    const width = .300 - j * .014
    const depth = .145 - j * .011
    const profile = roundRect(width, depth, .025)
    profile.holes.push(new T.Path(roundRect(width - .020, depth - .019, .018).getPoints().reverse()))
    housing(sump, profile, .016, m.cast, 0, -.085 - j * .014, 0, .004)
  }
  box(sump, .273, .012, .118, m.cast, 0, -.116, 0, .005)
  for (const x of [-.11, -.077, -.042, 0, .042, .077, .11]) box(sump, .01, .012, .107, m.cast, x, -.111)
  bolt(sump, m.polish, -.095, -.102, .066, 'z', .009)

  const bearings = a.add('bearings', { offset: [0, -.052, 0] })
  for (const x of journals) {
    sleeve(bearings, .028, .0213, .0148, m.cast, x, 0, 0, 'x')
    sleeve(bearings, .0213, mainRadius + .00002, .0146, m.milled, x, 0, 0, 'x')
    for (const z of [-.029, .029]) {
      box(bearings, .013, .024, .015, m.forged, x, -.008, z)
      bolt(bearings, m.milled, x, .005, z)
    }
  }

  const crank = a.add('crank', { offset: [0, -.105, 0], pose: (part, s) => { part.rotation.x = degrees(s.angle) } })
  for (const x of journals) cylinder(crank, mainRadius, .023, m.polish, x, 0, 0, 'x')
  cylinder(crank, .018, .050, m.forged, -.167, 0, 0, 'x')
  cylinder(crank, .016, .062, m.forged, .164, 0, 0, 'x')
  for (const id of cylinderIds) {
    const x = cylinderX(id)
    const throwGroup = new T.Group()
    throwGroup.rotation.x = degrees(-firingAngle(id))
    crank.add(throwGroup)
    cylinder(throwGroup, crankpinRadius, .034, m.polish, x, d.crankRadius, 0, 'x')
    for (const side of [-1, 1]) {
      const cheek = new T.Shape()
      cheek.moveTo(-.012, .053)
      cheek.quadraticCurveTo(-.027, .037, -.019, .014)
      cheek.bezierCurveTo(-.016, -.013, -.034, -.027, -.034, -.048)
      cheek.quadraticCurveTo(0, -.077, .034, -.048)
      cheek.bezierCurveTo(.034, -.027, .016, -.013, .019, .014)
      cheek.quadraticCurveTo(.027, .037, .012, .053)
      cheek.quadraticCurveTo(0, .061, -.012, .053)
      add(throwGroup, extrude(cheek, .009, .0023), m.forged, x + side * .025 - .0045).rotation.y = Math.PI / 2
    }
    const liner = a.add('liner', { index: id, exterior: true, section: 'clip', offset: [0, .027, 0] })
    sleeve(liner, bore + .0031, bore, linerLength, m.iron, x, linerMiddle)
    sleeve(liner, bore + .0035, bore, .004, m.milled, x, deck - .004)
    const edge = a.add('liner', { index: id, qualifier: 'seção', section: 'cap' })
    for (const side of [-1, 1]) box(edge, .003, linerLength, .001, m.polish, x + side * bore, linerMiddle, .004)
    const chamber = a.add('chamber', { index: id, section: 'cap', offset: [0, .045, 0] })
    const arch = Array.from({ length: 17 }, (_, i) => {
      const angle = Math.PI + i * Math.PI / 16
      return [x + Math.cos(angle) * (bore - .002), deck + .002, Math.sin(angle) * (bore - .002)]
    })
    tube(chamber, arch, .0015, m.milled, 32)

    const locatePin = (part: T.Group, s: EngineState) => {
      part.position.set(x, s.cylinders[id - 1].pinY, 0)
    }
    const piston = a.add('piston', { index: id, offset: [0, .090, 0], pose: locatePin })
    const crown = p.compressionHeight
    const skirt = crown - p.length
    const ringSeats = [crown - .0035, crown - .0063, crown - .0100]
    // The profile proceeds from the oil-control groove to the top compression groove.
    const orderedGrooves = [2, 1, 0].flatMap((index) => {
      const y = ringSeats[index], half = p.ringHeights[index] / 2 + .00008
      return [[pistonRadius, y - half], [pistonRadius - .003, y - half],
        [pistonRadius - .003, y + half], [pistonRadius, y + half]]
    })
    revolve(piston, [[.026, skirt], [.033, skirt + .002], [pistonRadius - .0004, -.003],
      [pistonRadius, .007], ...orderedGrooves, [pistonRadius, crown - .0008],
      [pistonRadius - .001, crown], [.022, crown], [.015, d.crownAbovePin], [0, d.crownAbovePin]], m.milled)
    for (const side of [-1, 1]) {
      sleeve(piston, .013, wristRadius + .00004, .008, m.cast, side * .020, 0, 0, 'x')
      for (const z of [-.022, .022]) box(piston, .006, .022, .004, m.forged, side * .022, -.001, z).rotation.x = -z * 12
    }
    const rings = a.add('rings', { index: id, offset: [0, .123, 0], pose: locatePin })
    for (const [index, thickness] of p.ringHeights.entries()) {
      const outside = bore - .000008, inside = pistonRadius - .0026
      const material = [m.polish, m.forged, m.iron][index]
      revolve(rings, [[inside, -thickness / 2], [outside, -thickness / 2], [outside, thickness / 2],
        [inside, thickness / 2], [inside, -thickness / 2]], material, 0, ringSeats[index], 0, .008, 2 * Math.PI - .016)
    }
    const pin = a.add('pin', { index: id, offset: [.036 * (id - 2), .090, .066], pose: locatePin })
    sleeve(pin, wristRadius, .0047, p.pinLength, m.polish, 0, 0, 0, 'x')

    const toward = new T.Vector3()
    const rod = a.add('rod', { index: id, offset: [0, -.055, 0], pose: (part, state, timing) => {
      const s = state.cylinders[id - 1]
      part.position.set(x, s.crankY, s.crankZ)
      toward.set(0, s.pinY - s.crankY, -s.crankZ).normalize()
      part.quaternion.setFromUnitVectors(UP, toward)
      part.children[0].scale.y = timing.rodLength / d.rodLength
      part.children[1].position.y = timing.rodLength
    } })
    const web = new T.Group()
    rod.add(web)
    const beam = new T.Shape()
    beam.moveTo(-.020, .016)
    beam.bezierCurveTo(-.008, .035, -.010, .075, -.008, d.rodLength - .009)
    beam.lineTo(.008, d.rodLength - .009)
    beam.bezierCurveTo(.010, .075, .008, .035, .020, .014)
    beam.quadraticCurveTo(0, .026, -.020, .014)
    add(web, extrude(beam, .009, .0016), m.forged, -.0045).rotation.y = Math.PI / 2
    for (const side of [-1, 1]) {
      box(web, .006, .086, .004, m.milled, .006, .072, side * .007).rotation.x = -side * .021
    }
    const smallEnd = new T.Group()
    rod.add(smallEnd)
    sleeve(smallEnd, .013, wristRadius + .00001, .019, m.forged, 0, 0, 0, 'x')
    sleeve(rod, .025, .02052, .019, m.forged, 0, 0, 0, 'x')
    sleeve(rod, .02052, crankpinRadius + .00002, .0158, m.milled, 0, 0, 0, 'x')
    for (const z of [-.019, .019]) bolt(rod, m.milled, 0, -.010, z, 'y', .0042)
  }

  const flywheel = a.add('flywheel', { offset: [-.101, 0, 0], pose: (part, state) => {
    part.position.x = flywheelMount.x
    part.rotation.x = degrees(state.angle)
  } })
  cylinder(flywheel, .104, flywheelMount.bodyWidth, m.iron, 0, 0, 0, 'x')
  sleeve(flywheel, flywheelMount.ringRadius, .100, .015, m.milled, -.006, 0, 0, 'x')
  sleeve(flywheel, .067, .051, .005, m.forged, .01, 0, 0, 'x')
  cylinder(flywheel, .037, .027, m.cast, .004, 0, 0, 'x')
  teeth(flywheel, flywheelMount.ringRadius, 96, .017, m.forged)
  for (let i = 0; i < 8; i++) {
    const theta = i * Math.PI / 4
    bolt(flywheel, m.milled, .019, .028 * Math.cos(theta), .028 * Math.sin(theta), 'x')
  }
}
