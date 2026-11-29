// Pure kinematics for Renault Sandero 2018 BR chassis systems:
// - Hydraulic dual-circuit diagonal brakes with Bosch ABS/EBD (258 mm ventilated front discs + 203 mm rear drums)
// - Electro-hydraulic rack-and-pinion steering (10.6 m turning circle, 16.4:1 ratio, Ackermann geometry)
// - Front MacPherson strut + Rear torsion-beam suspension
// - Articulated body panels (hood, doors, tailgate)

export const chassisSpec = {
  wheelbaseM: 2.590,
  frontTrackM: 1.497,
  rearTrackM: 1.486,
  turningCircleM: 10.6,
  steeringRatio: 16.4,
  maxWheelSteerDeg: 32,
  frontDiscMm: 258,
  rearDrumMm: 203,
  frontBrakeBias: 0.70,
  rearBrakeBias: 0.30,
  maxBrakePressureBar: 110,
} as const

export type BrakeTelemetry = {
  pedalRatio: number // 0..1
  pedalAngleRad: number
  absModulating: boolean
  absPulse: number // 0..1 oscillation at ~12 Hz when ABS active
  masterPressureBar: number
  frontPressureBar: number
  rearPressureBar: number
  caliperClampMm: number
  rearShoeExpandMm: number
  thermalGlow: number // 0..1 rotor/caliper heat highlight
  wheelSpeedFactor: number // 1 (free) -> 0 (locked/stopped)
  statusLabel: string
}

export function brakeKinematics(
  brakeLevel: number,
  absEnabled: boolean,
  timeSec = 0,
): BrakeTelemetry {
  const pedalRatio = Math.max(0, Math.min(1, brakeLevel))
  const absModulating = absEnabled && pedalRatio >= 0.72
  const absPulse = absModulating ? 0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * 11) : 1
  const masterPressureBar = pedalRatio * chassisSpec.maxBrakePressureBar
  const frontMod = absModulating ? 0.72 + 0.28 * absPulse : 1
  const rearMod = absModulating ? 0.68 + 0.32 * (1 - absPulse * 0.6) : 1
  const frontPressureBar = masterPressureBar * frontMod
  // EBD limits rear drum hydraulic pressure at high deceleration to prevent rear lock-up.
  const rearPressureBar = Math.min(masterPressureBar * 0.62, 46) * rearMod
  const thermalGlow = pedalRatio > 0.15 ? Math.min(1, (pedalRatio - 0.15) / 0.85) : 0
  const wheelSpeedFactor = Math.max(0, 1 - pedalRatio * 0.92)
  const statusLabel = pedalRatio < 0.05
    ? 'Pedal solto · discos e tambores livres'
    : absModulating
      ? 'ABS + EBD modulando pressão (evita travamento)'
      : pedalRatio > 0.65
        ? 'Frenagem forte · 70% dianteira / 30% traseira'
        : 'Frenagem progressiva · servo-freio atuando'

  return {
    pedalRatio,
    pedalAngleRad: pedalRatio * 0.36,
    absModulating,
    absPulse,
    masterPressureBar,
    frontPressureBar,
    rearPressureBar,
    caliperClampMm: pedalRatio * 2.4,
    rearShoeExpandMm: pedalRatio * 3.0,
    thermalGlow,
    wheelSpeedFactor,
    statusLabel,
  }
}

export type SteeringTelemetry = {
  steerDeg: number // -32..+32 (+ = left turn toward +X, - = right turn toward -X)
  leftWheelRad: number // driver-side (+X) front wheel yaw around +Y
  rightWheelRad: number // passenger-side (-X) front wheel yaw around +Y
  steeringWheelRad: number // cabin steering wheel rotation
  rackShiftX: number // metres lateral rack displacement
  pumpAssistBar: number // electro-hydraulic pump assist pressure
  turningRadiusM: number // Infinity when straight
  directionLabel: string
}

export function steeringKinematics(steerDegRaw: number): SteeringTelemetry {
  const steerDeg = Math.max(-chassisSpec.maxWheelSteerDeg, Math.min(chassisSpec.maxWheelSteerDeg, steerDegRaw))
  const avgRad = (steerDeg * Math.PI) / 180
  let leftWheelRad = avgRad
  let rightWheelRad = avgRad
  let turningRadiusM = Infinity

  // Authentic Ackermann steering geometry: inner wheel turns slightly sharper than outer wheel.
  if (Math.abs(avgRad) > 0.002) {
    const L = chassisSpec.wheelbaseM
    const T = chassisSpec.frontTrackM
    const R = L / Math.tan(Math.abs(avgRad))
    turningRadiusM = Math.max(chassisSpec.turningCircleM / 2, Math.hypot(R + T / 2, L))
    const inner = Math.atan(L / Math.max(0.5, R - T / 2))
    const outer = Math.atan(L / (R + T / 2))
    if (avgRad > 0) {
      // Turning left (+Y yaw turns +Z nose toward +X driver side): +X is inner wheel!
      leftWheelRad = inner
      rightWheelRad = outer
    } else {
      // Turning right (-Y yaw turns +Z nose toward -X passenger side): -X is inner wheel!
      leftWheelRad = -outer
      rightWheelRad = -inner
    }
  }

  const rackShiftX = Math.abs(avgRad) < 1e-6 ? 0 : -Math.sin(avgRad) * 0.068
  const steeringWheelRad = avgRad * chassisSpec.steeringRatio
  const pumpAssistBar = 8 + (Math.abs(steerDeg) / chassisSpec.maxWheelSteerDeg) * 78
  const directionLabel = Math.abs(steerDeg) < 1
    ? 'Centro · rodas alinhadas (0°)'
    : steerDeg > 0
      ? `Esterçando à esquerda (+${Math.round(steerDeg)}°)`
      : `Esterçando à direita (${Math.round(steerDeg)}°)`

  return {
    steerDeg,
    leftWheelRad,
    rightWheelRad,
    steeringWheelRad,
    rackShiftX,
    pumpAssistBar,
    turningRadiusM,
    directionLabel,
  }
}

export type SuspensionTelemetry = {
  frontCompressionM: number // positive = compressed upward (wheel moves up toward fender)
  rearCompressionM: number
  frontSpringScale: number // 1 = nominal, < 1 compressed, > 1 rebound
  rearSpringScale: number
  bodyPitchRad: number
}

export function suspensionKinematics(bumpActive: boolean, timeSec: number): SuspensionTelemetry {
  if (!bumpActive) {
    return {
      frontCompressionM: 0,
      rearCompressionM: 0,
      frontSpringScale: 1,
      rearSpringScale: 1,
      bodyPitchRad: 0,
    }
  }
  const omega = 3.2
  const frontCompressionM = Math.sin(timeSec * omega) * 0.036
  // Rear axle encounters the road undulation slightly after the front axle.
  const rearCompressionM = Math.sin(timeSec * omega - 1.05) * 0.034
  return {
    frontCompressionM,
    rearCompressionM,
    frontSpringScale: 1 - frontCompressionM * 2.9,
    rearSpringScale: 1 - rearCompressionM * 2.9,
    bodyPitchRad: (frontCompressionM - rearCompressionM) * 0.25,
  }
}

export function exteriorDoorPose(hoodOpen: boolean, doorsOpen: boolean, bootOpen: boolean) {
  return {
    hoodX: hoodOpen ? -0.86 : 0, // lifts front (+Z) upward around +X hinge
    doorLeftY: doorsOpen ? -0.96 : 0, // +X driver doors swing outward toward +X
    doorRightY: doorsOpen ? 0.96 : 0, // -X passenger doors swing outward toward -X
    bootX: bootOpen ? 1.18 : 0, // rear tailgate swings up and back around +X roof hinge
  }
}
