import type { CylinderId } from '../engine/specifications/b4d'
import type { PartKind } from '../engine/components/catalog'
import type { VehicleView } from '../engine/components/vehicle-systems'
import type { GearId } from '../engine/kinematics/transmission'
import type { WasherCommand, WasherFault } from '../engine/kinematics/washer'
import type { PaintId, WheelStyle } from '../engine/specifications/sandero-trim'
import type { Fuel } from '../engine/telemetry/performance'
import type { ActiveFaultOverlay, AudienceLevel, PillarId } from '../data/schema'
export const modes = [
  { id: 'assembly', label: 'Montado', detail: 'Vista externa' },
  { id: 'cutaway', label: 'Corte técnico', detail: 'Seção longitudinal' },
  { id: 'xray', label: 'Raio X', detail: 'Carcaças translúcidas' },
  { id: 'exploded', label: 'Vista explodida', detail: 'Eixos de montagem' },
  { id: 'combustion', label: 'Combustão', detail: 'Centelha e frente de chama' },
  { id: 'injection', label: 'Injeção', detail: 'Pulverização no duto' },
  { id: 'flow', label: 'Fluxo', detail: 'Do injetor à ponteira' },
  { id: 'isolated', label: 'Isolar peça', detail: 'Inspeção individual' },
] as const
export type Mode = typeof modes[number]['id']
export type CameraView = 'studio' | 'front' | 'top' | 'timing' | 'exhaust' | 'fuel' | 'chamber' | 'vehicle' | 'cockpit'

export type CarLayerId = 'body' | 'interior' | 'engineBay' | 'wheels'
export type CarLayers = Record<CarLayerId, boolean>
export const defaultCarLayers: CarLayers = {
  body: true,
  interior: true,
  engineBay: true,
  wheels: true,
}

export type DriveFlowKind =
  | 'start-circuit'
  | 'start-crank'
  | 'intake-air'
  | 'fuel-feed'
  | 'power-stroke'
  | 'lubrication'
  | 'coolant'
  | 'charging'
  | 'clutch-open'
  | 'clutch-close'
  | 'drivetrain'
  | 'gearbox-mesh'

export type StarterPhase = 'engaging' | 'cranking' | 'disengaging' | 'retracted'
export type ClutchPhase = 'engaged' | 'disengaging' | 'disengaged' | 'engaging'

export type CameraFocus = {
  target: readonly [number, number, number]
  direction: readonly [number, number, number]
  distance: number
}

export type GuideVisual = {
  stepIndex: number
  flow: DriveFlowKind
  focusParts: readonly PartKind[]
  revealParts?: readonly PartKind[]
  starter: StarterPhase
  clutch: ClutchPhase
  axlesMoving: boolean
  fanMoving: boolean
  current?: 'start' | 'charge'
  gear?: GearId
  shiftFrom?: GearId
  cameraFocus: CameraFocus
  transitionFrom?: readonly [number, number, number]
  transitionTo?: readonly [number, number, number]
  transitionParts?: readonly PartKind[]
}

export type GuideMotion = {
  visual?: GuideVisual
  progress: number
  transition: number
  entering: boolean
  gear?: GearId
  shiftFrom?: GearId
  shiftProgress?: number
  gearboxIsolateActive?: boolean
  washerCommand?: WasherCommand
  washerFault?: WasherFault
  washerPhase?: number
  hoodOpen?: boolean
  doorsOpen?: boolean
  bootOpen?: boolean
  brakeLevel?: number
  brakeAbs?: boolean
  steerDeg?: number
  suspensionBump?: boolean
  chassisTime?: number
  paint?: PaintId
  wheelStyle?: WheelStyle
  headlights?: boolean
  hazardLights?: boolean
  wipersActive?: boolean
  washerVisible?: boolean
  engineOn?: boolean
  liveRpm?: number
  fuel?: Fuel
  throttleDown?: boolean
}

export type SceneOptions = {
  mode: Mode
  opacity: number
  explosion: number
  selected: string
  cylinder: CylinderId
  labels: boolean
  quality: 'auto' | 'high' | 'low'
  particles: number
  camera: CameraView
  cameraRevision: number
  vehicleView: VehicleView
  teaching?: boolean
  oilHighlight?: boolean
  oilStage?: import('../engine/components/lubrication').OilStage | 'all'
  vehicleScope: boolean
  systemFlows?: boolean
  gasFuelFlows?: boolean
  didactic?: boolean
  stripHousing?: boolean
  gear?: GearId
  gearboxIsolateActive?: boolean
  gearboxHideCase?: boolean
  washerCommand?: WasherCommand
  washerFault?: WasherFault
  hoodOpen?: boolean
  doorsOpen?: boolean
  bootOpen?: boolean
  brakeLevel?: number
  brakeAbs?: boolean
  steerDeg?: number
  suspensionBump?: boolean
  layers?: CarLayers
  paint?: PaintId
  wheelStyle?: WheelStyle
  headlights?: boolean
  hazardLights?: boolean
  wipersActive?: boolean
  guideVisual?: GuideVisual
  pillar?: PillarId
  ghostParts?: readonly PartKind[]
  highlightParts?: readonly PartKind[]
  activeFault?: ActiveFaultOverlay | null
  audienceLevel?: AudienceLevel
}

export function showsOil(options: SceneOptions) {
  if (options.guideVisual) return options.guideVisual.flow === 'lubrication'
  if (options.systemFlows === false) return false
  if (options.didactic || options.stripHousing) return true
  const engineCut = options.mode === 'cutaway' && (!options.vehicleScope || options.vehicleView === 'overview')
  return engineCut || options.vehicleScope && options.vehicleView === 'lubrication' &&
    ['assembly', 'xray', 'cutaway'].includes(options.mode)
}
