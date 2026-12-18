import { brakeKinematics } from '../kinematics/chassis'
import { transmissionMetrics, type GearId } from '../kinematics/transmission'
import { washerState, type WasherCommand, type WasherFault } from '../kinematics/washer'
import { performanceAt, type Fuel } from '../telemetry/performance'

export type PaintId =
  | 'branco-glacier'
  | 'prata-etoile'
  | 'cinza-acier'
  | 'preto-nacre'
  | 'vermelho-vivo'
  | 'vermelho-fogo'

export type PaintSpec = {
  id: PaintId
  name: string
  code: string
  finish: 'Sólida' | 'Metálica'
  hex: number
  css: string
  metalness: number
  roughness: number
  clearcoat: number
}

// Paleta oficial Renault Sandero 1.0 SCe 2018 Brasil (catálogo X52)
export const sanderoPaints: Record<PaintId, PaintSpec> = {
  'branco-glacier': {
    id: 'branco-glacier',
    name: 'Branco Glacier',
    code: '369',
    finish: 'Sólida',
    hex: 0xeaeef2,
    css: '#eaeef2',
    metalness: 0.06,
    roughness: 0.18,
    clearcoat: 0.96,
  },
  'prata-etoile': {
    id: 'prata-etoile',
    name: 'Prata Étoile',
    code: 'KNM',
    finish: 'Metálica',
    hex: 0xb5bfca,
    css: '#b5bfca',
    metalness: 0.68,
    roughness: 0.22,
    clearcoat: 0.95,
  },
  'cinza-acier': {
    id: 'cinza-acier',
    name: 'Cinza Acier',
    code: 'KNA',
    finish: 'Metálica',
    hex: 0x5c6570,
    css: '#5c6570',
    metalness: 0.66,
    roughness: 0.23,
    clearcoat: 0.94,
  },
  'preto-nacre': {
    id: 'preto-nacre',
    name: 'Preto Nacré',
    code: '676',
    finish: 'Metálica',
    hex: 0x1a1e25,
    css: '#1a1e25',
    metalness: 0.58,
    roughness: 0.18,
    clearcoat: 0.98,
  },
  'vermelho-vivo': {
    id: 'vermelho-vivo',
    name: 'Vermelho Vivo',
    code: '727',
    finish: 'Sólida',
    hex: 0xc2202a,
    css: '#c2202a',
    metalness: 0.08,
    roughness: 0.19,
    clearcoat: 0.96,
  },
  'vermelho-fogo': {
    id: 'vermelho-fogo',
    name: 'Vermelho Fogo',
    code: 'NNP',
    finish: 'Metálica',
    hex: 0x871b25,
    css: '#871b25',
    metalness: 0.64,
    roughness: 0.21,
    clearcoat: 0.96,
  },
}

export const paintOrder: readonly PaintId[] = [
  'prata-etoile',
  'branco-glacier',
  'cinza-acier',
  'preto-nacre',
  'vermelho-vivo',
  'vermelho-fogo',
]

export const defaultPaint: PaintId = 'prata-etoile'

export type WheelStyle = 'magiceo' | 'vibe'
export const defaultWheelStyle: WheelStyle = 'vibe'

export type ExteriorLightsState = {
  lowBeam: boolean
  fogLights: boolean
  tailLights: boolean
  brakeLights: number // 0..1 intensity
  reverseLight: boolean
  reverseBlockedByF15: boolean
  hazardBlink: boolean
}

export function computeExteriorLights(params: {
  headlightsOn: boolean
  hazardOn: boolean
  brakeLevel: number
  gear: GearId
  wheelStyle: WheelStyle
  washerFault?: WasherFault
  timeSec: number
}): ExteriorLightsState {
  const { headlightsOn, hazardOn, brakeLevel, gear, wheelStyle, washerFault = 'none', timeSec } = params
  const brakeLights = brakeLevel > 0.04 ? Math.min(1, 0.35 + brakeLevel * 0.65) : 0
  const reverseRequested = gear === 'R'
  // No Sandero II 2018 (B52), o Fusível F17 / F25 (15 A, conforme lote/chicote) protege bomba do lavador e luz de ré (confirme o pictograma no verso da tampa do painel).
  const reverseBlockedByF15 = reverseRequested && washerFault === 'fuse'
  const reverseLight = reverseRequested && !reverseBlockedByF15
  const hazardBlink = hazardOn && Math.floor(timeSec * 2.8) % 2 === 0
  return {
    lowBeam: headlightsOn,
    fogLights: headlightsOn && wheelStyle === 'vibe',
    tailLights: headlightsOn,
    brakeLights,
    reverseLight,
    reverseBlockedByF15,
    hazardBlink,
  }
}

export type WiperState = {
  frontAngleRad: number
  rearAngleRad: number
  frontRunning: boolean
  rearRunning: boolean
}

export function computeWiperAngles(params: {
  wipersActive: boolean
  washerCommand?: WasherCommand
  washerFault?: WasherFault
  washerVisible: boolean
  timeSec: number
}): WiperState {
  const { wipersActive, washerCommand = 'off', washerFault = 'none', washerVisible, timeSec } = params
  const washerSim = washerVisible ? washerState(washerCommand, washerFault, 0) : undefined
  const frontRunning = wipersActive || Boolean(washerSim?.frontSpray)
  const rearRunning = (wipersActive && washerCommand !== 'front') || Boolean(washerSim?.rearSpray)
  // Varredura suave (~0..82° no para-brisa, ~0..125° no vidro traseiro)
  const frontCycle = 0.5 - 0.5 * Math.cos(timeSec * 4.4)
  const rearCycle = 0.5 - 0.5 * Math.cos(timeSec * 3.1)
  return {
    frontAngleRad: frontRunning ? frontCycle * 1.42 : 0,
    rearAngleRad: rearRunning ? rearCycle * 2.15 : 0,
    frontRunning,
    rearRunning,
  }
}

export type ClusterTelemetry = {
  rpm: number
  speedKmh: number
  gear: GearId
  fuel: Fuel
  engineOn: boolean
  gsi: 'up' | 'down' | null
  ecoScore: number
  ecoTip: string
  lamps: {
    battery: boolean
    oil: boolean
    abs: boolean
    brake: boolean
    lowBeam: boolean
    hazard: boolean
    reverseF15Fault: boolean
  }
}

export function computeClusterTelemetry(params: {
  rpm: number
  gear: GearId
  fuel: Fuel
  engineOn: boolean
  brakeLevel: number
  brakeAbs: boolean
  headlightsOn: boolean
  hazardOn: boolean
  washerFault?: WasherFault
  timeSec: number
}): ClusterTelemetry {
  const {
    rpm,
    gear,
    fuel,
    engineOn,
    brakeLevel,
    brakeAbs,
    headlightsOn,
    hazardOn,
    washerFault = 'none',
    timeSec,
  } = params
  const effectiveRpm = engineOn ? rpm : 0
  const perf = performanceAt(effectiveRpm, fuel)
  const tx = transmissionMetrics(gear, effectiveRpm, perf.torque)
  const speedKmh = Math.abs(tx.speedKmh)
  const br = brakeKinematics(brakeLevel, brakeAbs, timeSec)

  // GSI (Gear Shift Indicator do Sandero 1.0 SCe 2018)
  let gsi: 'up' | 'down' | null = null
  if (engineOn && gear !== 'N' && gear !== 'R') {
    if (effectiveRpm >= 2650 && gear !== '5') gsi = 'up'
    else if (effectiveRpm > 600 && effectiveRpm <= 1250 && gear !== '1') gsi = 'down'
  }

  // Eco Scoring (0..100) do Media Nav Evolution
  const ecoScore = !engineOn
    ? 92
    : effectiveRpm <= 2500
      ? Math.round(88 + (1 - Math.abs(effectiveRpm - 1800) / 1800) * 10)
      : Math.max(24, Math.round(88 - ((effectiveRpm - 2500) / 4000) * 64))

  const ecoTip = !engineOn
    ? 'Motor pronto · dê a partida para avaliar condução'
    : gear === 'R'
      ? (washerFault === 'fuse' ? 'Atenção: Fusível F17 / F25 (15 A) aberto (sem luz de ré — confirme o pictograma no verso da tampa do painel)' : 'Câmera de ré ativa · linhas dinâmicas')
      : gsi === 'up'
        ? 'Eco Coaching: suba uma marcha para economizar'
        : effectiveRpm > 4500
          ? 'Eco Coaching: rotação alta · antecipe a troca'
          : 'Eco Coaching: faixa econômica do 1.0 SCe'

  return {
    rpm: effectiveRpm,
    speedKmh,
    gear,
    fuel,
    engineOn,
    gsi,
    ecoScore,
    ecoTip,
    lamps: {
      battery: !engineOn,
      oil: !engineOn,
      abs: br.absModulating || !brakeAbs,
      brake: brakeLevel > 0.08,
      lowBeam: headlightsOn,
      hazard: hazardOn && Math.floor(timeSec * 2.8) % 2 === 0,
      reverseF15Fault: gear === 'R' && washerFault === 'fuse',
    },
  }
}
