import { cylinderX, deck, valveSeat, type CylinderId } from '../specifications/b4d'

export const exhaustOutlet = { x: -.009, y: deck + .024, z: -.071 }

export function intakeRunner(id: CylinderId) {
  const x = cylinderX(id)
  return [[x - .019, .095, .137], [x - .017, .107, .151], [x - .007, .172, .151],
    [x, .218, .112], [x, .221, .059]]
}

export function intakePort(id: CylinderId, pair: -1 | 1) {
  const x = cylinderX(id), dx = pair * valveSeat.pairOffset
  return [...intakeRunner(id), [x + dx * .68, deck + .018, .036],
    [x + dx, valveSeat.height + .002, valveSeat.sideOffset], [x + dx, deck - .003, .012]]
}

export function exhaustPort(id: CylinderId, pair: -1 | 1) {
  const x = cylinderX(id), dx = pair * valveSeat.pairOffset
  return [[x + dx, deck - .004, -.012], [x + dx, valveSeat.height, -valveSeat.sideOffset],
    [x + dx * .61, deck + .018, -.028], [x, deck + .024, -.043],
    [x * .48 + exhaustOutlet.x, exhaustOutlet.y + .004, -.057],
    [exhaustOutlet.x, exhaustOutlet.y, exhaustOutlet.z]]
}

export function exhaustPath(id: CylinderId, pair: -1 | 1) {
  const { x, y, z } = exhaustOutlet
  return [...exhaustPort(id, pair), [x, y - .009, z - .024], [x, y - .054, z - .072],
    [x, y - .115, z - .076]]
}
