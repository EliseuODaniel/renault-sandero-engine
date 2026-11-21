import { cylinderX, deck, type CylinderId } from '../specifications/b4d'

export const injectorBodyLength = .033
export const fuelTint = '#ffc45f'

export function injectorLine(id: CylinderId) {
  const x = cylinderX(id)
  const nozzle = { x, y: .224, z: .099 }
  const throat = { x, y: deck + .0135, z: .040 }
  const gap = Math.hypot(nozzle.y - throat.y, nozzle.z - throat.z)
  const inlet = {
    x,
    y: nozzle.y + (nozzle.y - throat.y) * injectorBodyLength / gap,
    z: nozzle.z + (nozzle.z - throat.z) * injectorBodyLength / gap,
  }
  return { nozzle, throat, inlet }
}
