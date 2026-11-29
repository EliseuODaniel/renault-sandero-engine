import { expect, it } from 'vitest'
import { computeDidacticCutawayFrame, didacticInspectionPhases } from '../engine/cutaway-visual'
import { defaultFuel } from '../engine/telemetry/performance'
import { defaultTiming } from '../engine/timing/cycle'

it('sincroniza abertura de válvulas, entrada de gasolina, centelha, saída de fumaça e lubrificação no corte didático', () => {
  const phases = didacticInspectionPhases(defaultTiming)

  // 1. Intake valve open + gasoline/air mixture entering.
  const intake = computeDidacticCutawayFrame(phases.intakeFuel, 1, defaultTiming, defaultFuel, 950)
  expect(intake.intakeOpenRatio).toBeGreaterThan(0.2)
  expect(intake.exhaustOpenRatio).toBe(0)
  expect(intake.intakeFlowIntensity).toBeGreaterThan(0.2)
  expect(intake.intakeStatus).toContain('Aberta')
  expect(intake.oilSplashEnergy).toBeGreaterThan(0.4)

  // 2. Spark ignition near TDC with both valves closed.
  const spark = computeDidacticCutawayFrame(phases.ignition, 1, defaultTiming, defaultFuel, 950)
  expect(spark.intakeOpenRatio).toBe(0)
  expect(spark.exhaustOpenRatio).toBe(0)
  expect(spark.sparkIntensity).toBeGreaterThan(0.5)

  // 3. Expanding combustion flame with both valves closed.
  const burn = computeDidacticCutawayFrame(phases.combustion, 1, defaultTiming, defaultFuel, 950)
  expect(burn.intakeOpenRatio).toBe(0)
  expect(burn.exhaustOpenRatio).toBe(0)
  expect(burn.flameIntensity).toBeGreaterThan(0.5)

  // 4. Exhaust valve open + smoke exiting through the right port.
  const exhaust = computeDidacticCutawayFrame(phases.exhaustSmoke, 1, defaultTiming, defaultFuel, 950)
  expect(exhaust.exhaustOpenRatio).toBeGreaterThan(0.8)
  expect(exhaust.intakeOpenRatio).toBe(0)
  expect(exhaust.exhaustSmokeIntensity).toBeGreaterThan(0.75)
  expect(exhaust.exhaustStatus).toContain('fumaça')
  expect(exhaust.oilSplashEnergy).toBeGreaterThan(0.4)
})
