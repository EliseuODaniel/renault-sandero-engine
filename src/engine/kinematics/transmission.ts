import { degrees } from '../specifications/b4d'

export type GearId = 'N' | '1' | '2' | '3' | '4' | '5' | 'R'
export const gearOrder: readonly GearId[] = ['N', '1', '2', '3', '4', '5', 'R']

export type GearSpec = {
  id: GearId
  label: string
  short: string
  ratio: number // signed: > 0 forward, < 0 reverse, 0 neutral
  inputTeeth: number
  outputTeeth: number
  idlerTeeth?: number
  x: number // axial position along X inside JH3 casing
  sleeve?: '12' | '34' | '5' | 'R'
  sleeveShift?: number // axial displacement of sleeve when engaged
  summary: string
  detail: string
}

// Authentic Renault Sandero 1.0 SCe 2018 BR (B4D + JH3) final drive (4.93:1) & 185/65 R15 rolling circumference.
export const finalDriveRatio = 4.93
export const tireCircumferenceM = 1.953

// Internal JH3 shaft coordinates in model space (metres, +Z front, +X driver/gearbox side).
export const gearboxLayout = {
  inputAxis: { y: .022, z: .006 },
  outputAxis: { y: -.036, z: -.030 },
  // Center-to-center distance between primary and secondary shafts (~68.3 mm).
  shaftDistance: Math.hypot(.022 - (-.036), .006 - (-.030)),
  reverseX: .342,
  reverseInputRadius: .0145,
  reverseOutputRadius: .0430,
  reverseIdlerRadius: .0200,
  reverseRestX: .376,
  finalPinionX: .298,
  diffX: .354,
  diffY: -.056,
  diffZ: -.150,
} as const

// Solve exact 2-circle intersection in the YZ plane so the reverse idler gear
// physically meshes tooth-to-tooth with BOTH the input reverse pinion and the output reverse gear.
function solveReverseIdlerAxis() {
  const { inputAxis, outputAxis, reverseInputRadius, reverseOutputRadius, reverseIdlerRadius } = gearboxLayout
  const r1 = reverseInputRadius + reverseIdlerRadius
  const r2 = reverseOutputRadius + reverseIdlerRadius
  const dy = outputAxis.y - inputAxis.y
  const dz = outputAxis.z - inputAxis.z
  const d = Math.hypot(dy, dz)
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a))
  const my = inputAxis.y + (a * dy) / d
  const mz = inputAxis.z + (a * dz) / d
  // Choose the forward (+Z) branch so the 3rd shaft stands clearly visible from the front-oblique view.
  const y1 = my + (h * dz) / d
  const z1 = mz - (h * dy) / d
  const y2 = my - (h * dz) / d
  const z2 = mz + (h * dy) / d
  return z1 >= z2 ? { y: y1, z: z1 } : { y: y2, z: z2 }
}

export const reverseIdlerAxis = solveReverseIdlerAxis()

export const gears: Record<GearId, GearSpec> = {
  N: {
    id: 'N',
    label: 'Ponto morto (Neutro)',
    short: 'N',
    ratio: 0,
    inputTeeth: 0,
    outputTeeth: 0,
    x: .342,
    summary: 'Eixo primário gira, mas nenhuma luva trava engrenagens no eixo secundário.',
    detail: 'Com todas as luvas centradas e a engrenagem da ré recolhida, as engrenagens giram livres sobre rolamentos sem transmitir torque ao diferencial.',
  },
  '1': {
    id: '1',
    label: '1ª marcha',
    short: '1ª',
    ratio: 4.09,
    inputTeeth: 11,
    outputTeeth: 45,
    x: .318,
    sleeve: '12',
    sleeveShift: -.013,
    summary: 'Pinhão pequeno no primário aciona a maior coroa: máxima multiplicação de torque.',
    detail: 'No Sandero 1.0 SCe 2018 (JH3), o motor dá 4,09 voltas para 1 volta do eixo secundário (20,2:1 com o diferencial de 4,93:1). Força máxima para vencer a inércia na arrancada.',
  },
  '2': {
    id: '2',
    label: '2ª marcha',
    short: '2ª',
    ratio: 2.24,
    inputTeeth: 17,
    outputTeeth: 38,
    x: .366,
    sleeve: '12',
    sleeveShift: .013,
    summary: 'Luva 1ª/2ª desliza para o outro lado e engata relação forte para ganhar embalo.',
    detail: 'A engrenagem motora cresce e a movida diminui em relação à 1ª (total 11,0:1), ampliando a velocidade sem perder fôlego em subidas e saídas de esquina.',
  },
  '3': {
    id: '3',
    label: '3ª marcha',
    short: '3ª',
    ratio: 1.39,
    inputTeeth: 23,
    outputTeeth: 32,
    x: .408,
    sleeve: '34',
    sleeveShift: -.012,
    summary: 'Luva 3ª/4ª trava um par equilibrado para uso urbano e retomadas.',
    detail: 'Com diâmetros mais próximos (total 6,9:1), o eixo secundário gira bem mais depressa que em 1ª e 2ª, mantendo o motor na faixa útil de torque.',
  },
  '4': {
    id: '4',
    label: '4ª marcha',
    short: '4ª',
    ratio: 1.03,
    inputTeeth: 29,
    outputTeeth: 30,
    x: .448,
    sleeve: '34',
    sleeveShift: .012,
    summary: 'Engrenagens quase iguais: relação praticamente direta (1:1) antes do diferencial.',
    detail: 'O eixo secundário acompanha quase 1 para 1 o giro do virabrequim (redução efetiva feita quase toda pelo diferencial de 4,93:1).',
  },
  '5': {
    id: '5',
    label: '5ª marcha (Sobremarcha)',
    short: '5ª',
    ratio: 0.82,
    inputTeeth: 34,
    outputTeeth: 28,
    x: .496,
    sleeve: '5',
    sleeveShift: .011,
    summary: 'Engrenagem motora maior que a movida: o eixo secundário gira mais rápido que o motor.',
    detail: 'Na sobremarcha (overdrive, total 4,0:1), 1 volta do motor gera 1,22 volta no eixo secundário, permitindo velocidade de cruzeiro com RPM mais baixo e menos consumo.',
  },
  R: {
    id: 'R',
    label: 'Marcha à ré',
    short: 'Ré',
    ratio: -3.53,
    inputTeeth: 11,
    outputTeeth: 39,
    idlerTeeth: 19,
    x: gearboxLayout.reverseX,
    sleeve: 'R',
    summary: 'Uma 3ª engrenagem intermediária (dentes retos) entra no meio e inverte o sentido de giro.',
    detail: 'De 1ª a 5ª há apenas 2 engrenagens (1 inversão de sentido). Na Ré, a engrenagem intermediária desliza para unir primário e secundário — 2 inversões fazem o eixo secundário e as rodas girarem ao contrário, com relação curta de força.',
  },
}

export const forwardGears: readonly GearSpec[] = [gears['1'], gears['2'], gears['3'], gears['4'], gears['5']]

export function gearRadii(gear: GearSpec) {
  const ratio = Math.abs(gear.ratio)
  if (!ratio) return { input: 0, output: 0 }
  const input = gearboxLayout.shaftDistance / (1 + ratio)
  return { input, output: gearboxLayout.shaftDistance - input }
}

export type TransmissionMetrics = {
  gear: GearSpec
  totalRatio: number
  outputRpm: number
  wheelRpm: number
  wheelTorqueNm: number
  speedKmh: number
  direction: 'forward' | 'reverse' | 'neutral'
}

export function transmissionMetrics(gearId: GearId, engineRpm: number, engineTorqueNm: number): TransmissionMetrics {
  const gear = gears[gearId]
  if (gear.ratio === 0) {
    return { gear, totalRatio: 0, outputRpm: 0, wheelRpm: 0, wheelTorqueNm: 0, speedKmh: 0, direction: 'neutral' }
  }
  const totalRatio = gear.ratio * finalDriveRatio
  const outputRpm = engineRpm / gear.ratio
  const wheelRpm = engineRpm / totalRatio
  const wheelTorqueNm = engineTorqueNm * Math.abs(totalRatio)
  const speedKmh = (wheelRpm * tireCircumferenceM * 60) / 1000
  return {
    gear,
    totalRatio,
    outputRpm,
    wheelRpm,
    wheelTorqueNm,
    speedKmh,
    direction: gear.ratio > 0 ? 'forward' : 'reverse',
  }
}

export type ShiftMotion = {
  gear: GearId
  fromGear?: GearId
  /** 0..1 animation progress during a gearshift (1 = settled in `gear`). */
  shiftProgress: number
}

/**
 * Computes physical clutch separation (0 = coupled, 1 = pedal pressed),
 * active sleeve axial positions, reverse idler slide (0 = retracted, 1 = meshed),
 * and effective output shaft / wheel rotation angles in radians.
 */
export function gearboxKinematics(engineAngleDeg: number, shift: ShiftMotion) {
  const p = Math.max(0, Math.min(1, shift.shiftProgress))
  const shifting = p < 1 && shift.fromGear != null && shift.fromGear !== shift.gear

  // Phase 1 (0..0.28): clutch presses open. Phase 2 (0.28..0.72): forks move sleeves/idler.
  // Phase 3 (0.72..1.0): clutch closes smoothly.
  const clutchOpen = shifting
    ? p < .28 ? p / .28 : p < .72 ? 1 : (1 - p) / .28
    : 0

  const effectiveGear: GearId = shifting && p < .48 ? shift.fromGear! : shift.gear
  const engaged = !shifting || p >= .68

  const sleevePosition = (group: '12' | '34' | '5') => {
    const targetFor = (id: GearId) => {
      const spec = gears[id]
      return spec.sleeve === group ? (spec.sleeveShift ?? 0) : 0
    }
    if (!shifting) return targetFor(shift.gear)
    const fromPos = targetFor(shift.fromGear!)
    const toPos = targetFor(shift.gear)
    if (p < .28) return fromPos
    if (p < .48) return fromPos * (1 - (p - .28) / .20)
    if (p < .72) return toPos * ((p - .48) / .24)
    return toPos
  }

  const reverseSlide = (() => {
    const fromR = shift.fromGear === 'R' ? 1 : 0
    const toR = shift.gear === 'R' ? 1 : 0
    if (!shifting) return toR
    if (p < .28) return fromR
    if (p < .48) return fromR * (1 - (p - .28) / .20)
    if (p < .72) return toR * ((p - .48) / .24)
    return toR
  })()

  const inputRad = degrees(engineAngleDeg)
  const spec = gears[shift.gear]
  // Output shaft rotates opposite to input on forward gears (2 gears = 1 inversion)
  // and SAME sign as input on Reverse (3 gears via idler = 2 inversions -> wheels spin backward!).
  const outputRad = engaged && spec.ratio !== 0 ? -inputRad / spec.ratio : 0
  // Differential crown + front axles invert once more at the final drive mesh:
  // forward gears -> positive wheel rotation (+); Reverse -> negative wheel rotation (-)!
  const wheelRad = outputRad === 0 ? 0 : -outputRad / finalDriveRatio
  const idlerRad = reverseSlide > .45 ? -inputRad * (gears.R.inputTeeth / gears.R.idlerTeeth!) : 0

  return {
    clutchOpen,
    engaged,
    effectiveGear,
    inputRad,
    outputRad,
    wheelRad,
    idlerRad,
    sleeves: {
      s12: sleevePosition('12'),
      s34: sleevePosition('34'),
      s5: sleevePosition('5'),
    },
    reverseSlide,
  }
}

const leverCoords: Record<GearId, { lateral: number, foreAft: number }> = {
  N: { lateral: 0, foreAft: 0 },
  '1': { lateral: -1, foreAft: 1 },
  '2': { lateral: -1, foreAft: -1 },
  '3': { lateral: 0, foreAft: 1 },
  '4': { lateral: 0, foreAft: -1 },
  '5': { lateral: 1, foreAft: 1 },
  R: { lateral: 1, foreAft: -1 },
}

/**
 * Computes the cabin H-gate shift lever position (lateral: -1..+1, foreAft: -1..+1)
 * following the real 3-stage manual H-pattern motion: pull out -> cross neutral gate -> engage.
 */
export function shifterLeverPose(shift: ShiftMotion) {
  const p = Math.max(0, Math.min(1, shift.shiftProgress))
  const to = leverCoords[shift.gear]
  if (p >= 1 || !shift.fromGear || shift.fromGear === shift.gear) {
    return { lateral: to.lateral, foreAft: to.foreAft }
  }
  const from = leverCoords[shift.fromGear]
  if (p < .24) return { lateral: from.lateral, foreAft: from.foreAft }
  if (p < .44) {
    const t = (p - .24) / .20
    return { lateral: from.lateral, foreAft: from.foreAft * (1 - t) }
  }
  if (p < .58) {
    const t = (p - .44) / .14
    return { lateral: from.lateral + (to.lateral - from.lateral) * t, foreAft: 0 }
  }
  if (p < .76) {
    const t = (p - .58) / .18
    return { lateral: to.lateral, foreAft: to.foreAft * t }
  }
  return { lateral: to.lateral, foreAft: to.foreAft }
}

/**
 * Returns which internal gear pair & synchronizer sleeve are actively transmitting torque
 * for didactic gear-isolation filtering.
 */
export function activeGearComponents(gear: GearId) {
  if (gear === 'R') {
    return { forwardGear: undefined as GearId | undefined, sleeve: undefined as '12' | '34' | '5' | undefined, reverse: true, neutralDemo: false }
  }
  if (gear === 'N') {
    return { forwardGear: '1' as GearId, sleeve: '12' as const, reverse: false, neutralDemo: true }
  }
  const spec = gears[gear]
  return {
    forwardGear: gear,
    sleeve: spec.sleeve === '12' || spec.sleeve === '34' || spec.sleeve === '5' ? spec.sleeve : undefined,
    reverse: false,
    neutralDemo: false,
  }
}
