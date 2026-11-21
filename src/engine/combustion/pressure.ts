import { cylinderVolume, type CylinderState } from '../kinematics/mechanism'
import { burnDuration, cycleDegrees, valveWindow, type Timing } from '../timing/cycle'

const intakeBar = .92
const exhaustBar = 1.06
const compressionExponent = 1.28
const expansionExponent = 1.23

function smoothInterval(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

// Quasi-static teaching model. Pressures are absolute; the constants for
// heat release, reservoir pressure and blowdown are illustrative.
export function chamberPressure(state: CylinderState, timing: Timing) {
  const { phase, volume, clearance } = state
  const intake = valveWindow('intake', timing)
  const exhaust = valveWindow('exhaust', timing)
  const intakeVolume = cylinderVolume(intake.close, timing.rodLength)
  const atTdc = intakeBar * (intakeVolume / clearance) ** compressionExponent
  const ignition = cycleDegrees - timing.advance
  const normalizedVolume = (clearance / volume) ** expansionExponent

  if (phase >= intake.close) {
    const compression = intakeBar * (intakeVolume / volume) ** compressionExponent
    const heat = 38 * smoothInterval(ignition, ignition + burnDuration, phase)
    return compression + heat * normalizedVolume
  }

  const gasExchange = Math.max(exhaust.close, intake.open)
  if (phase >= gasExchange) {
    return exhaustBar + (intakeBar - exhaustBar) * smoothInterval(gasExchange, gasExchange + 36, phase)
  }

  const heat = 38 * smoothInterval(ignition, ignition + burnDuration, cycleDegrees + phase)
  const closedCylinder = (atTdc + heat) * normalizedVolume
  const blowdown = smoothInterval(exhaust.open, exhaust.open + 58, phase)
  return closedCylinder + (exhaustBar - closedCylinder) * blowdown
}
