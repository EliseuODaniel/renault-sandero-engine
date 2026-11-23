import { degrees, dimensions, mm, specification, wrap, type CylinderId } from '../specifications/b4d'

export const cycleDegrees = 720
export const firingInterval = 240
// Illustrative crank-angle windows shared by the heat release and the 3D scene.
export const sparkDuration = 4
export const burnDuration = 34
export const firingAngle = (id: CylinderId) => (id - 1) * firingInterval
export const phaseAngle = (angle: number, id: CylinderId) => wrap(angle - firingAngle(id), cycleDegrees)
export const strokes = [
  { name: 'Expansão', color: '#ffad54', short: 'EXP', help: 'A pressão empurra o pistão. Perto do fim da descida, as válvulas de escape começam a abrir.' },
  { name: 'Escape', color: '#b2bfca', short: 'ESC', help: 'O pistão sobe e desloca os gases pelo coletor integrado ao cabeçote.' },
  { name: 'Admissão', color: '#63caff', short: 'ADM', help: 'O ar entra pelas válvulas de admissão. O injetor pulveriza combustível a montante, no duto.' },
  { name: 'Compressão', color: '#b8a5fa', short: 'COM', help: 'Após o fechamento da admissão, o pistão comprime a mistura. A centelha ocorre antes do ponto morto superior.' },
] as const

export type Timing = {
  advance: number
  intakePhase: number
  exhaustPhase: number
  duration: number
  lift: number
  rodLength: number
}
export const defaultTiming: Timing = {
  advance: specification.initialTiming,
  intakePhase: 0,
  exhaustPhase: 0,
  duration: 224,
  lift: mm(8),
  rodLength: dimensions.rodLength,
}

export const cams = {
  intake: { center: 470, direction: 1 },
  exhaust: { center: 250, direction: -1 },
} as const
export type ValveSide = keyof typeof cams

export function valveWindow(side: ValveSide, timing: Timing) {
  const shift = side === 'intake' ? timing.intakePhase : timing.exhaustPhase
  const center = cams[side].center - shift
  return { center, open: center - timing.duration / 2, close: center + timing.duration / 2 }
}

export function valveLift(phase: number, side: ValveSide, timing: Timing) {
  const relative = wrap(phase - valveWindow(side, timing).center + 360, cycleDegrees) - 360
  return liftProfile(relative, timing)
}

export function liftProfile(relativeCrankAngle: number, timing: Timing) {
  const halfDuration = timing.duration / 2
  return Math.abs(relativeCrankAngle) < halfDuration
    ? timing.lift * Math.cos(degrees(90 * relativeCrankAngle / halfDuration)) ** 2
    : 0
}

// An illustrative port injection pulse, phased once per 720° per cylinder.
// The injector can wet the port before the valve starts to open.
export function injectionWindow(timing: Timing) {
  return { start: valveWindow('intake', timing).open - 28, duration: 64 }
}

export function injectionPulse(phase: number, timing: Timing) {
  const { start, duration } = injectionWindow(timing)
  const sinceStart = wrap(phase - start, cycleDegrees)
  return sinceStart < duration ? Math.sin(Math.PI * sinceStart / duration) ** 2 : 0
}

export function ignitionAge(phase: number, timing: Timing) {
  return wrap(phase + timing.advance, cycleDegrees)
}

/** Qualitative intake direction for a slow, quasi-static four-stroke cycle. */
export function intakeFlow(phase: number, timing: Timing) {
  const atOverlap = Math.max(360, valveWindow('exhaust', timing).close)
  const distance = Math.min(phase - atOverlap, 540 - phase)
  return Math.max(-1, Math.min(1, distance / 8))
}

/** Relative charge transport after fuel reaches the port, for the inspection view. */
export function mixtureInflow(phase: number, intakeLift: number, timing: Timing) {
  const sinceStart = wrap(phase - injectionWindow(timing).start, cycleDegrees)
  const available = Math.max(0, Math.min(1, (sinceStart - 8) / 27))
  const valve = Math.min(1, intakeLift / .004)
  return available * valve * Math.max(0, intakeFlow(phase, timing))
}

function cylinderEvents(from: number, to: number, phase: number) {
  const after = Math.floor((from - phase) / firingInterval) + 1
  const last = Math.floor((to - phase) / firingInterval)
  return Array.from({ length: Math.max(0, last - after + 1) }, (_, index) => {
    const step = after + index
    return { angle: step * firingInterval + phase, id: (wrap(step, 3) + 1) as CylinderId }
  })
}

export function ignitionEvents(from: number, to: number, advance: number) {
  return cylinderEvents(from, to, -advance)
}

// The teaching model uses smoothstep heat release. Its steepest rise is
// halfway through the burn, a proxy for the structural sound excitation.
export function combustionEvents(from: number, to: number, timing: Timing) {
  return cylinderEvents(from, to, burnDuration / 2 - timing.advance)
}

export function exhaustEvents(from: number, to: number, timing: Timing) {
  return cylinderEvents(from, to, valveWindow('exhaust', timing).open)
}
