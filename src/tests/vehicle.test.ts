import * as T from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { Assembly } from '../engine/components/assembly'
import { buildExterior } from '../engine/components/exterior'
import { buildHead } from '../engine/components/head'
import { buildDistribution } from '../engine/components/drivetrain'
import { buildLower } from '../engine/components/lower'
import { buildVehicle } from '../engine/components/vehicle'
import { vehicleSystems } from '../engine/components/vehicle-systems'
import { engineState } from '../engine/kinematics/mechanism'
import { defaultTiming } from '../engine/timing/cycle'

function assembledVehicle() {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillText() {} }) }) })
  const assembly = new Assembly()
  buildLower(assembly)
  buildHead(assembly)
  buildDistribution(assembly)
  buildExterior(assembly)
  buildVehicle(assembly)
  const state = engineState(0, defaultTiming)
  for (const part of assembly.parts) part.pose?.(part.object, state, defaultTiming)
  assembly.root.updateMatrixWorld(true)
  return assembly
}

function partBounds(assembly: Assembly, id: string) {
  const part = assembly.parts.find(part => part.info.id === id)
  if (!part) throw new Error(`Peça ausente na montagem: ${id}`)
  return new T.Box3().setFromObject(part.root)
}

afterEach(() => vi.unstubAllGlobals())

it('fecha os trajetos de ar, arrefecimento, combustível e escape nos pontos de conexão', () => {
  const assembly = assembledVehicle()
  for (const [line, targets] of [
    ['coolantLines', ['radiator', 'thermostat', 'water', 'expansionTank', 'oilcooler']],
    ['airduct', ['airbox', 'throttle']],
    ['fuelLine', ['fuelPump', 'fuelFilter', 'rail']],
    ['exhaustPipe', ['catalyst', 'resonator', 'muffler']],
  ] as const) {
    const ends: T.Vector3[] = []
    const part = assembly.parts.find(part => part.info.id === line)!
    part.object.traverse(object => {
      if (!(object instanceof T.Mesh) || !(object.geometry instanceof T.TubeGeometry)) return
      const { path } = object.geometry.parameters
      ends.push(object.localToWorld(path.getPoint(0)), object.localToWorld(path.getPoint(1)))
    })
    for (const target of targets) {
      const bounds = partBounds(assembly, target).expandByScalar(.004)
      expect(ends.some(end => bounds.containsPoint(end)), `${line} → ${target}`).toBe(true)
    }
  }
})

it('encaixa a embreagem no volante e os dois semieixos no diferencial dianteiro', () => {
  const assembly = assembledVehicle()
  const clutch = partBounds(assembly, 'clutch')
  const flywheelPart = assembly.parts.find(part => part.info.kind === 'flywheel')!
  const flywheel = new T.Box3().setFromObject(flywheelPart.object.children[0])
  expect(clutch.min.x).toBeCloseTo(flywheel.max.x, 6)
  expect(clutch.max.y).toBeLessThan(flywheel.max.y)
  const gearbox = partBounds(assembly, 'transmission')
  for (const axle of ['axle-1', 'axle-2']) expect(gearbox.intersectsBox(partBounds(assembly, axle))).toBe(true)
  const coveredKinds = new Set(assembly.parts.map(part => part.info.kind))
  for (const system of Object.values(vehicleSystems)) {
    for (const kind of system.parts) expect(coveredKinds.has(kind), kind).toBe(true)
  }
})

it('posiciona bateria, câmbio, filtro de ar e distribuição nos lados reais do Sandero 1.0 SCe 2018', () => {
  const assembly = assembledVehicle()
  const centerX = (id: string) => partBounds(assembly, id).getCenter(new T.Vector3()).x
  // Looking from the front bumper (+Z -> -Z), +X is the viewer's right (driver side)
  // and -X is the viewer's left (passenger side).
  for (const driverSide of ['battery', 'ecu', 'transmission', 'clutch', 'flywheel', 'starter', 'airbox', 'airfilter', 'throttle', 'thermostat', 'muffler', 'brakeBooster', 'absModule', 'washerFuse']) {
    expect(centerX(driverSide), `${driverSide} à direita (+X, lado do motorista)`).toBeGreaterThan(0)
  }
  for (const passengerSide of ['chain', 'timingcover', 'belt', 'alternator', 'water', 'oilpump', 'expansionTank', 'coldStart', 'piston-1', 'washerTank', 'washerPump']) {
    expect(centerX(passengerSide), `${passengerSide} à esquerda (-X, lado do passageiro)`).toBeLessThan(0)
  }

  // Ensure driver-side (+X) battery & ECU stay cleanly clear of the front-left MacPherson coil spring!
  const batteryBox = partBounds(assembly, 'battery')
  const ecuBox = partBounds(assembly, 'ecu')
  const frontSusp = assembly.parts.find(p => p.info.id === 'frontSuspension')!
  const springBoxes: T.Box3[] = []
  frontSusp.object.traverse(obj => {
    if (obj instanceof T.Mesh && obj.geometry instanceof T.TubeGeometry) {
      const box = new T.Box3().setFromObject(obj)
      if (box.min.y > 0.05) springBoxes.push(box)
    }
  })
  expect(springBoxes.length).toBeGreaterThanOrEqual(2)
  for (const springBox of springBoxes) {
    expect(batteryBox.intersectsBox(springBox), 'bateria não encosta na mola McPherson').toBe(false)
    expect(ecuBox.intersectsBox(springBox), 'central ECU não encosta na mola McPherson').toBe(false)
  }
})
