import { specification } from '../specifications/b4d'

export function revTarget(configuredRpm: number, pedalDown: boolean) {
  return pedalDown
    ? specification.rpmLimit
    : Math.max(specification.idleRpm, Math.min(specification.rpmLimit, configuredRpm))
}

export function advanceRevs(rpm: number, target: number, dt: number) {
  // Illustrative response of a freely revving engine, without drivetrain load.
  const timeConstant = target > rpm ? .48 : .67
  const next = target + (rpm - target) * Math.exp(-dt / timeConstant)
  return Math.abs(next - target) < .8 ? target : next
}

export function acousticLoad(rpm: number, target: number) {
  const opening = (target - specification.idleRpm) / (specification.rpmLimit - specification.idleRpm)
  return Math.max(0, Math.min(1, .44 * opening + (target - rpm) / 3200))
}
