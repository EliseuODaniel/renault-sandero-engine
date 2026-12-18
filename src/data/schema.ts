import type { PartKind } from '../engine/components/catalog'
import type { VehicleSystem } from '../engine/components/vehicle-systems'
import type { CameraFocus, CarLayers } from '../scene/view'

export type PillarId = 'know' | 'understand' | 'fix'
export type SafetyGate = 'diy' | 'caution' | 'shop-only'
export type AudienceLevel = 'basic' | 'technical'
export type FuseBoxLocation = 'cabin' | 'engine-bay'
export type ReferenceTabId = 'specs' | 'maintenance' | 'fuses' | 'locate'

export interface ActiveFaultOverlay {
  partKinds: readonly PartKind[]
  severity: 'info' | 'attention' | 'stop-now'
  label: string
  cameraFocus?: CameraFocus
  occludersToGhost?: readonly PartKind[]
}

export interface PartMetadata {
  kind: PartKind
  system: VehicleSystem
  summaryBasic: string
  summaryTechnical: string
  oemCodes?: readonly string[]
  aftermarketRefs?: readonly string[]
  fluidSpec?: string
  torqueSpec?: string
  cameraFocus?: CameraFocus
  occludersToGhost?: readonly PartKind[]
}

export interface FuseSlot {
  id: string
  box: FuseBoxLocation
  code: string
  kind: 'fuse' | 'relay'
  amps?: number
  circuits: readonly string[]
  symptoms: readonly string[]
  relatedParts: readonly PartKind[]
  anchorPart: PartKind
  batchNote?: string
}

export interface MaintenanceItem {
  id: string
  intervalKm: 10000 | 20000 | 30000 | 40000 | 60000 | 80000 | 100000
  severeIntervalKm: number
  action: 'replace' | 'inspect' | 'adjust'
  title: string
  partKinds: readonly PartKind[]
  fluidOrSpec: string
  oemCodes?: readonly string[]
  torqueSpec?: string
  safetyGate: SafetyGate
  guideId?: string
}

export interface DtcEntry {
  code: string
  title: string
  system: VehicleSystem
  meaningBasic: string
  meaningTechnical: string
  relatedParts: readonly PartKind[]
  diagnosticTreeId: string
  warningNote?: string
}

export interface DiagnosticNode {
  id: string
  kind: 'question' | 'test' | 'conclusion'
  prompt: string
  method?: 'visual' | 'sound' | 'multimeter' | 'obd2' | 'physical'
  expectedValue?: string
  focusParts: readonly PartKind[]
  cameraFocus?: CameraFocus
  faultSimId?: string
  safetyGate: SafetyGate
  safetyWarning?: string
  branches?: readonly { label: string; nextNodeId: string }[]
  repairGuideId?: string
}

export interface DiagnosticTree {
  id: string
  symptom: string
  aliases: readonly string[]
  dtcCodes: readonly string[]
  system: VehicleSystem
  severity: 'info' | 'attention' | 'stop-now'
  hypotheses: readonly { rank: number; cause: string; probability: 'high' | 'medium' | 'low'; partKind: PartKind }[]
  entryNodeId: string
  nodes: Readonly<Record<string, DiagnosticNode>>
}

export interface RepairGuide {
  id: string
  title: string
  system: VehicleSystem
  difficulty: 'easy' | 'medium' | 'shop-only'
  estimatedMinutes: number
  safetyGate: SafetyGate
  safetyBanner: string
  tools: readonly string[]
  partsAndFluids: readonly { label: string; spec: string; oem?: string }[]
  torques: readonly { fastener: string; value: string }[]
  steps: readonly {
    title: string
    instruction: string
    partKinds: readonly PartKind[]
    cameraFocus?: CameraFocus
    caution?: string
  }[]
  postCheck: readonly string[]
}

export interface QuickLocatePoint {
  id: string
  title: string
  category: 'fluid' | 'electrical' | 'filter' | 'safety'
  summary: string
  partKind: PartKind
  cameraFocus: CameraFocus
  openHood?: boolean
  openDoors?: boolean
  openBoot?: boolean
  occludersToGhost?: readonly PartKind[]
  layers?: Partial<CarLayers>
}

export interface CausalChain {
  id: string
  title: string
  subtitle: string
  system: VehicleSystem
  steps: readonly {
    title: string
    basic: string
    technical: string
    partKinds: readonly PartKind[]
    cameraFocus?: CameraFocus
  }[]
}

export interface GlossaryEntry {
  term: string
  full: string
  basic: string
  technical: string
}

export interface SpatialQuizItem {
  id: string
  question: string
  hint: string
  answerPartKinds: readonly PartKind[]
  explanation: string
  system: VehicleSystem
  cameraFocus?: CameraFocus
}
