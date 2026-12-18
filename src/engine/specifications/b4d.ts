export const mm = (millimetres: number) => millimetres / 1000
export const degrees = (angle: number) => angle * Math.PI / 180
export const wrap = (angle: number, period: number) => ((angle % period) + period) % period

export const specification = {
  designation: 'B4D HS',
  index: 'B4D 401',
  displacementCm3: 999,
  bore: mm(71),
  stroke: mm(84.1),
  compressionRatio: 12,
  rpmLimit: 6500, // Simulator range, not a verified ECU fuel-cut point.
  idleRpm: 950, // Marcha lenta com A/C ligado (nominal quente sem A/C: ~830–850 rpm).
  initialTiming: 5,
  peakPowerRpm: 6300,
  manualPowerRpm: 6250,
  peakTorqueRpm: 3500,
  ethanol: { powerCv: 82, torqueKgfM: 10.5 },
  gasoline: { powerCv: 79, torqueKgfM: 10.2 },
} as const

// Nominal dimensions from applicable replacement-part catalogs.
// Rod center distance is inferred from the shank and the two bore radii.
export const pistonDimensions = {
  diameter: mm(70.94),
  compressionHeight: mm(24.4),
  dome: mm(1.6),
  length: mm(38.4),
  pinDiameter: mm(18),
  pinLength: mm(48),
  ringHeights: [mm(1), mm(1.2), mm(2)],
} as const
export const rodDimensions = {
  shank: mm(94),
  smallBore: pistonDimensions.pinDiameter,
  bigBore: mm(40.8),
  crankpin: mm(38),
  mainJournal: mm(39),
} as const
export const valveDimensions = {
  intake: { length: mm(93.45), headDiameter: mm(28), stemDiameter: mm(4.98), face: 45 },
  exhaust: { length: mm(95.9), headDiameter: mm(23.9), stemDiameter: mm(4.97), face: 30 },
} as const

// World axes: X along the shafts, Y up the bores, Z toward the intake.
const rodLength = rodDimensions.shank + (rodDimensions.smallBore + rodDimensions.bigBore) / 2
export const deck = rodLength + specification.stroke / 2 + pistonDimensions.compressionHeight + pistonDimensions.dome + mm(4)
export const dimensions = {
  crankRadius: specification.stroke / 2,
  cylinderPitch: mm(91),
  rodLength,
  crownAbovePin: pistonDimensions.compressionHeight + pistonDimensions.dome,
  camHeight: deck + mm(109),
  camSeparation: mm(71),
  timingX: mm(-166),
} as const
export const rodAdjustment = { min: 120, max: 124.4, step: .1 } as const
export const valveSeat = { height: deck + mm(6), sideOffset: mm(14.5), pairOffset: mm(14.7) } as const

export const cylinderIds = [1, 2, 3] as const
export type CylinderId = typeof cylinderIds[number]
export const cylinderX = (id: CylinderId) => (id - 2) * dimensions.cylinderPitch
export const cylinderArea = Math.PI * (specification.bore / 2) ** 2
export const sweptVolume = cylinderArea * specification.stroke
export const clearanceVolume = sweptVolume / (specification.compressionRatio - 1)

// The interface is positioned procedurally. The ring envelopes a nominal
// 190 mm clutch disc. The ring and housing sizes are illustrative.
export const flywheelMount = { x: mm(179), bodyWidth: mm(17), ringRadius: mm(108) } as const
