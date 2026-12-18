import { describe, expect, it } from 'vitest'
import {
  computeClusterTelemetry,
  computeExteriorLights,
  computeWiperAngles,
  defaultWheelStyle,
  paintOrder,
  sanderoPaints,
} from '../engine/specifications/sandero-trim'

describe('Renault Sandero 1.0 SCe 2018 trim, lighting, wipers, and cockpit cluster', () => {
  it('exposes the 6 official 2018 Renault Brasil paint finishes', () => {
    expect(paintOrder).toHaveLength(6)
    expect(sanderoPaints['branco-glacier'].finish).toBe('Sólida')
    expect(sanderoPaints['prata-etoile'].finish).toBe('Metálica')
    expect(sanderoPaints['vermelho-vivo'].code).toBe('727')
    expect(sanderoPaints['preto-nacre'].code).toBe('676')
    expect(defaultWheelStyle).toBe('vibe')
  })

  it('couples reverse light to gear R and disables it when Fuse F15 is blown', () => {
    const okRev = computeExteriorLights({
      headlightsOn: true,
      hazardOn: true,
      brakeLevel: 0.7,
      gear: 'R',
      wheelStyle: 'vibe',
      washerFault: 'none',
      timeSec: 0,
    })
    expect(okRev.lowBeam).toBe(true)
    expect(okRev.fogLights).toBe(true)
    expect(okRev.brakeLights).toBeGreaterThan(0.7)
    expect(okRev.reverseLight).toBe(true)
    expect(okRev.reverseBlockedByF15).toBe(false)
    expect(okRev.hazardBlink).toBe(true)

    const blownF15 = computeExteriorLights({
      headlightsOn: false,
      hazardOn: false,
      brakeLevel: 0,
      gear: 'R',
      wheelStyle: 'magiceo',
      washerFault: 'fuse',
      timeSec: 0.1,
    })
    expect(blownF15.reverseLight).toBe(false)
    expect(blownF15.reverseBlockedByF15).toBe(true)
    expect(blownF15.fogLights).toBe(false)
  })

  it('sweeps front and rear wipers when manually activated or during washer spray', () => {
    const parked = computeWiperAngles({ wipersActive: false, washerVisible: false, timeSec: 0.7 })
    expect(parked.frontRunning).toBe(false)
    expect(parked.frontAngleRad).toBe(0)

    const sprayingFront = computeWiperAngles({
      wipersActive: false,
      washerVisible: true,
      washerCommand: 'front',
      washerFault: 'none',
      timeSec: 0.7,
    })
    expect(sprayingFront.frontRunning).toBe(true)
    expect(sprayingFront.frontAngleRad).toBeGreaterThan(0.5)
    expect(sprayingFront.rearRunning).toBe(false)

    const sprayingRear = computeWiperAngles({
      wipersActive: false,
      washerVisible: true,
      washerCommand: 'rear',
      washerFault: 'none',
      timeSec: 0.9,
    })
    expect(sprayingRear.rearRunning).toBe(true)
    expect(sprayingRear.rearAngleRad).toBeGreaterThan(0.5)
  })

  it('computes live 2018 cluster telemetry, GSI shift advice, and Eco Scoring', () => {
    const upshift = computeClusterTelemetry({
      rpm: 3200,
      gear: '2',
      fuel: 'gasoline',
      engineOn: true,
      brakeLevel: 0,
      brakeAbs: true,
      headlightsOn: true,
      hazardOn: false,
      timeSec: 0,
    })
    expect(upshift.gsi).toBe('up')
    expect(upshift.speedKmh).toBeGreaterThan(25)
    expect(upshift.lamps.battery).toBe(false)
    expect(upshift.lamps.lowBeam).toBe(true)

    const downshift = computeClusterTelemetry({
      rpm: 1050,
      gear: '4',
      fuel: 'ethanol',
      engineOn: true,
      brakeLevel: 0.95,
      brakeAbs: true,
      headlightsOn: false,
      hazardOn: false,
      timeSec: 0,
    })
    expect(downshift.gsi).toBe('down')
    expect(downshift.lamps.abs).toBe(true)
    expect(downshift.lamps.brake).toBe(true)
    expect(downshift.ecoScore).toBeGreaterThan(70)
  })
})
