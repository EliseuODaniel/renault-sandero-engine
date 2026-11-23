import * as T from 'three'
import { cylinderIds, cylinderX, deck, degrees, dimensions as d, valveDimensions, valveSeat } from '../specifications/b4d'
import { cams, defaultTiming, firingAngle, liftProfile, valveWindow, type Timing, type ValveSide } from '../timing/cycle'
import { add, bolt, box, cylinder, extrude, housing, print, revolve, sleeve, tube } from '../geometry/shapes'
import { borePlate } from './lower'
import type { Assembly } from './assembly'

const baseCircle = .0093
const coverShift = d.camHeight - .261
export const camZ = (side: ValveSide) => cams[side].direction * d.camSeparation / 2

function lobeGeometry(timing: Timing) {
  const profile = new T.Shape()
  for (let j = 0; j < 144; j++) {
    const camAngle = j * 360 / 144
    const phi = degrees(camAngle)
    const radius = baseCircle + liftProfile(2 * Math.min(camAngle, 360 - camAngle), timing)
    const u = radius * Math.sin(phi), v = -radius * Math.cos(phi)
    if (j) profile.lineTo(u, v)
    else profile.moveTo(u, v)
  }
  profile.closePath()
  return extrude(profile, .008, .0007).rotateY(Math.PI / 2)
}

export function buildHead(a: Assembly) {
  let camGeometry = lobeGeometry(defaultTiming)
  let profileTiming = defaultTiming
  const lobes: T.Mesh[] = []
  const m = a.material
  const head = a.add('head', { exterior: true, section: 'clip', offset: [0, .062, 0] })
  housing(head, borePlate(.307, .139, .015, .0347), .015, m.cast, 0, deck + .002, 0, .0015)
  for (const side of [-1, 1]) {
    box(head, .297, .031 + coverShift, .010, m.cast, 0, .256 + coverShift / 2, side * .066, .0025)
    box(head, .291, .004, .012, m.milled, 0, .2695 + coverShift, side * .068)
  }
  box(head, .012, .031 + coverShift, .117, m.cast, .144, .256 + coverShift / 2, 0, .0037)
  box(head, .296, .027, .020, m.cast, 0, .229, -.058, .004)
  box(head, .296, .027, .020, m.cast, 0, .229, .058, .004)
  for (const x of [-.142, -.0455, .0455, .142]) {
    box(head, .014, .046 + coverShift, .123, m.cast, x, .236 + coverShift / 2, 0, .004)
    for (const z of [-.037, .037]) {
      cylinder(head, .015, .014, m.cast, x, d.camHeight - .010, z)
    }
  }
  for (const x of [-.126, -.106, -.077, -.058, -.020, .020, .058, .077, .106, .126]) {
    for (const z of [-.067, .067]) box(head, .0036, .022, .007, m.cast, x, .222, z).rotation.z = -.29
  }
  const cut = a.add('head', { qualifier: 'seção', section: 'cap' })
  for (const x of [-.140, -.0455, .0455, .140]) {
    box(cut, .019, .043 + coverShift, .0018, m.section, x, .2235 + coverShift / 2, .004, .0006)
    box(cut, .029, .007, .0018, m.milled, x, .247 + coverShift, .004, .0008)
  }

  const cover = a.add('cover', { exterior: true, section: 'clip', offset: [0, .106, 0] })
  cover.position.y = coverShift
  housing(cover, borePlate(.315, .151, .020, .010), .010, m.rubber, 0, .272, 0, .0034)
  housing(cover, borePlate(.300, .135, .023, .010), .015, m.plastic, 0, .283, 0, .006)
  box(cover, .136, .006, .044, m.plastic, .023, .301, -.032, .004)
  print('RENAULT   ·   1.0 SCe', .122, .025, cover, .023, .3042, -.032, 'top')
  box(cover, .129, .017, .0058, m.plastic, .036, .289, .067, .0013)
  print('RENAULT  1.0 SCe', .113, .010, cover, .036, .289, .0702, 'front', '#a7adb2')
  for (const id of cylinderIds) {
    const x = cylinderX(id)
    for (const z of [-.061, .061]) {
      cylinder(cover, .010, .013, m.plastic, x - .018, .289, z, 'y', 20)
      bolt(cover, m.milled, x - .018, .296, z, 'y', .0044)
    }
  }
  for (const x of [-.135, -.119, -.103, -.087, -.071, .102, .119, .135]) {
    box(cover, .0044, .006, .088, m.plastic, x, .299, 0, .0014)
  }
  cylinder(cover, .016, .017, m.plastic, -.119, .304, -.020)
  cylinder(cover, .018, .010, m.cap, -.119, .316, -.020, 'y', 20)
  box(cover, .027, .006, .007, m.cap, -.119, .323, -.020)
  print('OIL', .023, .009, cover, -.119, .3211, -.010, 'top', '#443114')

  for (const side of ['intake', 'exhaust'] as const) {
    const intake = side === 'intake'
    const z = camZ(side)
    const size = valveDimensions[side]
    const radius = size.headDiameter / 2
    const seatZ = valveSeat.sideOffset * cams[side].direction
    const angle = Math.atan2(z - seatZ, d.camHeight - valveSeat.height)
    const axisY = Math.cos(angle), axisZ = Math.sin(angle)
    const contact = Math.hypot(d.camHeight - valveSeat.height, z - seatZ) - baseCircle
    const cam = a.add(intake ? 'intakecam' : 'exhaustcam', {
      offset: [0, .076, z * 1.3],
      pose: (part, state, timing) => {
        part.rotation.x = degrees(state.camAngle + (intake ? timing.intakePhase : timing.exhaustPhase) / 2)
      },
    })
    cam.position.set(0, d.camHeight, z)
    cylinder(cam, .0064, .313, m.forged, 0, 0, 0, 'x')
    for (const x of [-.145, -.0455, .0455, .145]) cylinder(cam, .0104, .013, m.polish, x, 0, 0, 'x')
    for (const id of cylinderIds) {
      for (const [i, dx] of [-valveSeat.pairOffset, valveSeat.pairOffset].entries()) {
        const x = cylinderX(id) + dx
        const letter = i ? 'B' : 'A'
        const qualifier = (intake ? 'ADM ' : 'ESC ') + letter
        const locateValve = (part: T.Group, lift: number) => {
          part.position.set(x, valveSeat.height - lift * axisY, seatZ - lift * axisZ)
          part.rotation.x = angle
        }
        const valve = a.add(side, { index: id, qualifier: letter, offset: [0, .048, z * 1.6],
          pose: (part, state) => locateValve(part, state.cylinders[id - 1][side]) })
        locateValve(valve, 0)
        const stemRadius = size.stemDiameter / 2
        const faceHeight = .0024
        const faceInnerRadius = radius - faceHeight / Math.tan(degrees(size.face))
        revolve(valve, [[0, 0], [radius, 0], [radius, .0014], [faceInnerRadius, .0014 + faceHeight],
          [stemRadius + .0014, .007], [stemRadius, .015], [stemRadius, size.length], [0, size.length]], m.milled)
        sleeve(valve, .009, .003, .003, m.cast, 0, .0825)
        sleeve(valve, .004, stemRadius, .0025, m.polish, 0, size.length - .003)

        const lifter = a.add('tappet', { index: id, qualifier, offset: [0, .068, z * 1.5],
          pose: (part, state) => locateValve(part, state.cylinders[id - 1][side]) })
        locateValve(lifter, 0)
        sleeve(lifter, .009, .0067, .008, m.iron, 0, contact - .0045)
        cylinder(lifter, .009, .0014, m.forged, 0, contact - .0007, 0, 'y', 32)

        let springCoil: T.Mesh
        const springSpan = .040
        const spring = a.add('spring', { index: id, qualifier, offset: [0, .028, z * 1.3],
          pose: (_part, state) => {
            springCoil.scale.y = 1 - state.cylinders[id - 1][side] / springSpan
          } })
        locateValve(spring, 0)
        sleeve(spring, radius + .0006, radius - .0012, .0021, m.heat, 0, .0031)
        sleeve(spring, .0085, .0031, .0027, m.forged, 0, .041)
        sleeve(spring, .0043, .0026, .015, m.cast, 0, .033)
        const helix = Array.from({ length: 69 }, (_, j) => {
          const t = j / 68
          const theta = t * Math.PI * 13
          return [Math.cos(theta) * .0068, t * springSpan, Math.sin(theta) * .0068]
        })
        springCoil = tube(spring, helix, .00085, m.polish, 68)
        springCoil.position.y = .043

        const lobe = a.add('lobe', { index: id, qualifier, offset: [0, .077, z * 1.3],
          pose: (part, state, timing) => {
            part.rotation.x = angle + degrees((state.angle - firingAngle(id) - valveWindow(side, timing).center) / 2)
          } })
        lobe.position.set(x - .004, d.camHeight, z)
        lobes.push(add(lobe, camGeometry, m.polish))
      }
    }
  }

  for (const id of cylinderIds) {
    const x = cylinderX(id)
    const plug = a.add('plug', { index: id, offset: [0, .073, 0] })
    cylinder(plug, .004, .021, m.milled, x, deck + .014, 0, 'y', 16)
    for (let i = 0; i < 7; i++) sleeve(plug, .0044, .0039, .0009, m.forged, x, deck + .008 + .0016 * i)
    cylinder(plug, .006, .005, m.milled, x, deck + .025, 0, 'y', 6)
    cylinder(plug, .0040, .038, m.ceramic, x, deck + .047, 0, 'y', 16, .0031)
    for (let i = 0; i < 5; i++) sleeve(plug, .0044, .0036, .001, m.ceramic, x, deck + .048 + i * .0025)
    cylinder(plug, .0013, .006, m.polish, x, deck + .003, 0)

    const coil = a.add('coil', { index: id, exterior: true, section: 'hide', offset: [0, .137, 0] })
    coil.position.y = coverShift
    cylinder(coil, .0069, .074, m.rubber, x, .270, 0, 'y', 20)
    box(coil, .028, .012, .022, m.plastic, x - .003, .307, 0, .004)
    box(coil, .013, .008, .015, m.plastic, x - .017, .306, -.009)
    bolt(coil, m.milled, x + .011, .313, 0, 'y', .0038)
  }
  return (timing: Timing) => {
    if (timing.lift === profileTiming.lift && timing.duration === profileTiming.duration) return
    camGeometry.dispose()
    camGeometry = lobeGeometry(timing)
    for (const lobe of lobes) lobe.geometry = camGeometry
    profileTiming = timing
  }
}
