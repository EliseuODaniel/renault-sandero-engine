import * as T from 'three'
import { describe, expect, it } from 'vitest'
import { washerFaultOrder, washerFaults, washerState } from '../engine/kinematics/washer'
import { createWasherFlows } from '../scene/effects/washer-flows'
import type { SceneOptions } from '../scene/view'

const baseOptions: SceneOptions = {
  mode: 'xray',
  opacity: .26,
  explosion: .7,
  selected: 'washerPump',
  cylinder: 1,
  labels: false,
  quality: 'auto',
  particles: .8,
  camera: 'vehicle',
  cameraRevision: 0,
  vehicleView: 'washer',
  vehicleScope: true,
  systemFlows: true,
  washerCommand: 'front',
  washerFault: 'none',
}

describe('lavador do para-brisa (Renault Sandero 1.0 SCe 2018)', () => {
  it('inverte a polaridade e o sentido da válvula desviadora entre para-brisa e vidro traseiro', () => {
    const front = washerState('front', 'none', 120)
    expect(front.polarity).toBe(1)
    expect(front.motorSpinning).toBe(true)
    expect(front.audibleBuzz).toBe(true)
    expect(front.diverterShift).toBe(-1)
    expect(front.frontFlow).toBe(true)
    expect(front.frontSpray).toBe(true)
    expect(front.rearFlow).toBe(false)
    expect(front.rearSpray).toBe(false)

    const rear = washerState('rear', 'none', 120)
    expect(rear.polarity).toBe(-1)
    expect(rear.motorSpinning).toBe(true)
    expect(rear.diverterShift).toBe(1)
    expect(rear.impellerRad).toBe(-front.impellerRad)
    expect(rear.frontFlow).toBe(false)
    expect(rear.rearFlow).toBe(true)
    expect(rear.rearSpray).toBe(true)
  })

  it('modela fielmente os 5 defeitos reais de diagnóstico e conserto', () => {
    const fuse = washerState('front', 'fuse', 90)
    expect(fuse.batteryFeedActive).toBe(true)
    expect(fuse.fuseOutputActive).toBe(false)
    expect(fuse.motorSpinning).toBe(false)
    expect(fuse.audibleBuzz).toBe(false)
    expect(fuse.frontSpray).toBe(false)

    const connector = washerState('front', 'connector', 90)
    expect(connector.fuseOutputActive).toBe(true)
    expect(connector.connectorActive).toBe(false)
    expect(connector.motorSpinning).toBe(false)

    const motor = washerState('front', 'motor', 90)
    expect(motor.connectorActive).toBe(true)
    expect(motor.motorSpinning).toBe(false)
    expect(motor.audibleBuzz).toBe(false)

    // Defeito clássico Renault: bomba faz barulho, mas borracha inchada bloqueia as duas saídas.
    const diverter = washerState('front', 'diverter', 90)
    expect(diverter.motorSpinning).toBe(true)
    expect(diverter.audibleBuzz).toBe(true)
    expect(diverter.diverterSwollen).toBe(true)
    expect(diverter.diverterShift).toBe(0)
    expect(diverter.frontFlow).toBe(false)
    expect(diverter.frontSpray).toBe(false)

    const nozzles = washerState('front', 'nozzles', 90)
    expect(nozzles.motorSpinning).toBe(true)
    expect(nozzles.frontFlow).toBe(true)
    expect(nozzles.frontSpray).toBe(false)

    for (const id of washerFaultOrder) {
      expect(washerFaults[id].symptom.length).toBeGreaterThan(20)
      expect(washerFaults[id].howToTest.length).toBeGreaterThan(20)
      expect(washerFaults[id].howToFix.length).toBeGreaterThan(20)
    }
  })

  it('controla os jatos 3D e o marcador vermelho de defeito na cena Three.js', () => {
    const scene = new T.Scene()
    const flows = createWasherFlows(scene)

    flows.update(45, { ...baseOptions, washerCommand: 'front', washerFault: 'none' }, 1.2)
    const spray = scene.getObjectByName('washer-spray-jets')!
    const beacon = scene.getObjectByName('washer-fault-beacon')!
    expect(spray.visible).toBe(true)
    expect(beacon.visible).toBe(false)

    flows.update(45, { ...baseOptions, washerCommand: 'front', washerFault: 'diverter' }, 1.4)
    expect(spray.visible).toBe(false)
    expect(beacon.visible).toBe(true)

    flows.update(45, { ...baseOptions, vehicleView: 'overview' }, 1.6)
    expect(scene.getObjectByName('Fluxos do lavador do para-brisa')!.visible).toBe(false)
  })
})
