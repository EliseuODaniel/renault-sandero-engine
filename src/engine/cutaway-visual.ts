import { chamberPressure } from './combustion/pressure'
import { cylinderState, type CylinderState } from './kinematics/mechanism'
import { degrees, dimensions, wrap, type CylinderId } from './specifications/b4d'
import type { Fuel } from './telemetry/performance'
import {
  burnDuration,
  cams,
  ignitionAge,
  injectionPulse,
  intakeFlow,
  mixtureInflow,
  sparkDuration,
  valveWindow,
  type Timing,
} from './timing/cycle'

export type DidacticCutawayFrame = {
  cylinder: CylinderState
  fuel: Fuel
  angle: number
  phase: number
  crankRad: number
  /** 0 at TDC, 1 at BDC */
  pistonTravelRatio: number
  /** 0 closed, 1 peak lift */
  intakeOpenRatio: number
  /** 0 closed, 1 peak lift */
  exhaustOpenRatio: number
  /** 0..1 golden port fuel injector spray intensity */
  fuelSprayIntensity: number
  /** 0..1 cyan-blue + gasoline mixture streaming around the open intake valve */
  intakeFlowIntensity: number
  /** 0..1 compressed blue-cyan charge density in chamber */
  compressionIntensity: number
  /** 0..1 vivid yellow-white spark flash intensity at plug tip */
  sparkIntensity: number
  /** 0..1 glowing orange-amber combustion flame intensity */
  flameIntensity: number
  /** 0..1 smoky warm rust-amber exhaust gas inside chamber */
  chamberSmokeIntensity: number
  /** 0..1 smoke billowing out around the open exhaust valve into the right port */
  exhaustSmokeIntensity: number
  /** Radians for rotating DOHC intake & exhaust cam lobes (half crank speed) */
  intakeCamRad: number
  exhaustCamRad: number
  /** Dynamic oil sump wave tilt (radians) and splash energy (0..1) */
  oilSloshTilt: number
  oilWavePhase: number
  oilSplashEnergy: number
  /** Theoretical chamber pressure in bar */
  pressureBar: number
  /** Human-readable phase status for valve & lubrication readouts */
  intakeStatus: string
  exhaustStatus: string
  lubricationStatus: string
}

export function computeDidacticCutawayFrame(
  angle: number,
  cylinderId: CylinderId,
  timing: Timing,
  fuel: Fuel,
  rpm: number,
): DidacticCutawayFrame {
  const cylinder = cylinderState(angle, cylinderId, timing)
  const phase = cylinder.phase
  const maxLift = Math.max(0.001, timing.lift)
  const intakeOpenRatio = Math.max(0, Math.min(1, cylinder.intake / maxLift))
  const exhaustOpenRatio = Math.max(0, Math.min(1, cylinder.exhaust / maxLift))

  const strokeLength = dimensions.crankRadius * 2
  const pistonTravelRatio = Math.max(0, Math.min(1, cylinder.drop / strokeLength))
  const crankRad = degrees(phase)

  const fuelSprayIntensity = injectionPulse(phase, timing)
  const intakeDir = Math.max(0, intakeFlow(phase, timing))
  const rawMixture = mixtureInflow(phase, cylinder.intake, timing)
  const intakeFlowIntensity = Math.max(rawMixture, intakeOpenRatio * intakeDir * 0.92)

  // Compression builds smoothly from 540° (BDC) to 720° (TDC).
  const compressionProgress = phase >= 540 ? (phase - 540) / 180 : 0
  const compressionIntensity = phase >= 360 && phase < 540
    ? 0.35 + 0.3 * ((phase - 360) / 180)
    : phase >= 540
      ? 0.55 + 0.45 * compressionProgress
      : 0

  const fired = ignitionAge(phase, timing)
  const sparkIntensity = fired < sparkDuration * 1.6
    ? Math.max(0, 1 - fired / (sparkDuration * 1.6))
    : 0

  // Radiant combustion flame from ignition through ~135° ATDC, transitioning into warm exhaust smoke.
  let flameIntensity = 0
  if (fired < burnDuration) {
    flameIntensity = Math.sin(Math.min(1, fired / burnDuration) * Math.PI * 0.5)
  } else if (phase < 165) {
    flameIntensity = Math.max(0, 1 - (phase - (burnDuration - timing.advance)) / 135)
  }

  // Smoky exhaust gas builds as the flame cools near BDC and fills the chamber throughout the exhaust stroke.
  let chamberSmokeIntensity = 0
  if (phase >= 90 && phase < 180) {
    chamberSmokeIntensity = (phase - 90) / 90 * 0.85
  } else if (phase >= 180 && phase < 365) {
    chamberSmokeIntensity = 0.85 * Math.max(0.18, 1 - (phase - 180) / 215)
  }
  const exhaustSmokeIntensity = Math.max(
    exhaustOpenRatio * (phase < 365 ? 0.95 : 0.25),
    phase > 140 && phase < 380 && exhaustOpenRatio > 0.02 ? 0.4 + 0.6 * exhaustOpenRatio : 0,
  )

  // Align DOHC cam lobe nose to point directly down along the valve axis at peak valve window center.
  const intakeCenter = valveWindow('intake', timing).center
  const exhaustCenter = valveWindow('exhaust', timing).center
  const intakeCamRad = degrees((phase - intakeCenter) * 0.5 * cams.intake.direction)
  const exhaustCamRad = degrees((phase - exhaustCenter) * 0.5 * cams.exhaust.direction)

  // Oil bath dynamic sloshing + counterweight splash energy.
  const rpmFactor = Math.max(0.35, Math.min(1, rpm / 3500))
  const oilSloshTilt = Math.sin(crankRad) * 0.14 * (0.55 + 0.45 * rpmFactor)
  const oilWavePhase = crankRad * 2
  // Splash peaks as the crank counterweight sweeps through bottom dead center / oil meniscus.
  const sweep = 0.5 + 0.5 * Math.cos(crankRad - Math.PI)
  const oilSplashEnergy = 0.48 + 0.35 * sweep + 0.17 * rpmFactor

  const pressureBar = chamberPressure(cylinder, timing)
  const fuelName = fuel === 'gasoline' ? 'gasolina' : 'etanol'

  const intakeStatus = intakeOpenRatio > 0.05
    ? fuelSprayIntensity > 0.08
      ? `Aberta · ${fuelName} + ar entrando`
      : 'Aberta · mistura entrando no cilindro'
    : fuelSprayIntensity > 0.08
      ? `Fechada · injetor pulverizando ${fuelName}`
      : 'Fechada · vedando a câmara'

  const exhaustStatus = exhaustOpenRatio > 0.05
    ? 'Aberta · fumaça saindo pelo escape'
    : phase >= 180 && phase < 360
      ? 'Fechando após expulsão dos gases'
      : 'Fechada · retendo pressão'

  const lubricationStatus = rpm > 0
    ? 'Cárter agitado · borrifo na biela e película abaixo dos anéis'
    : 'Banho no cárter · anéis raspadores isolam o óleo da câmara'

  return {
    cylinder,
    fuel,
    angle: wrap(angle, 720),
    phase,
    crankRad,
    pistonTravelRatio,
    intakeOpenRatio,
    exhaustOpenRatio,
    fuelSprayIntensity,
    intakeFlowIntensity,
    compressionIntensity,
    sparkIntensity,
    flameIntensity,
    chamberSmokeIntensity,
    exhaustSmokeIntensity,
    intakeCamRad,
    exhaustCamRad,
    oilSloshTilt,
    oilWavePhase,
    oilSplashEnergy,
    pressureBar,
    intakeStatus,
    exhaustStatus,
    lubricationStatus,
  }
}

/** Helpful inspection crank phases (in cylinder phase degrees) for quick-focus buttons. */
export function didacticInspectionPhases(timing: Timing) {
  const intake = valveWindow('intake', timing)
  const exhaust = valveWindow('exhaust', timing)
  return {
    intakeFuel: wrap(intake.center - 28, 720),
    ignition: wrap(720 - timing.advance + 1, 720),
    combustion: wrap(burnDuration * 0.65 - timing.advance, 720),
    exhaustSmoke: wrap((exhaust.open + exhaust.close) / 2, 720),
  }
}
