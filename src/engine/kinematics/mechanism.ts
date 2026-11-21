import { clearanceVolume, cylinderArea, cylinderIds, degrees, dimensions, sweptVolume, type CylinderId } from '../specifications/b4d'
import { defaultTiming, phaseAngle, strokes, valveLift, type Timing } from '../timing/cycle'

export function pistonGeometry(angle: number, rodLength: number) {
  const { crankRadius: r } = dimensions
  if (!Number.isFinite(rodLength) || rodLength <= r) {
    throw new RangeError('A biela precisa ser maior que o raio da manivela.')
  }
  const theta = degrees(angle)
  const crankY = r * Math.cos(theta)
  const crankZ = r * Math.sin(theta)
  const pinY = crankY + Math.sqrt(rodLength ** 2 - crankZ ** 2)
  return { crankY, crankZ, pinY, drop: rodLength + r - pinY }
}

export function chamberClearance(rodLength: number) {
  // The deck, combustion chamber and piston remain fixed when changing the rod.
  const clearance = clearanceVolume + cylinderArea * (dimensions.rodLength - rodLength)
  if (!Number.isFinite(clearance) || clearance <= 0) throw new RangeError('Volume de câmara inválido.')
  return clearance
}

export function effectiveCompressionRatio(rodLength: number) {
  return 1 + sweptVolume / chamberClearance(rodLength)
}

export function cylinderVolume(phase: number, rodLength: number) {
  return chamberClearance(rodLength) + cylinderArea * pistonGeometry(phase, rodLength).drop
}

export function cylinderState(angle: number, id: CylinderId, timing = defaultTiming) {
  const phase = phaseAngle(angle, id)
  const pose = pistonGeometry(phase, timing.rodLength)
  const clearance = chamberClearance(timing.rodLength)
  return {
    id, phase, ...pose,
    stroke: strokes[Math.floor(phase / 180)],
    intake: valveLift(phase, 'intake', timing),
    exhaust: valveLift(phase, 'exhaust', timing),
    clearance,
    volume: clearance + cylinderArea * pose.drop,
  }
}

export function engineState(angle: number, timing: Timing) {
  return { angle, camAngle: angle / 2, cylinders: cylinderIds.map(id => cylinderState(angle, id, timing)) }
}
export type EngineState = ReturnType<typeof engineState>
export type CylinderState = ReturnType<typeof cylinderState>
