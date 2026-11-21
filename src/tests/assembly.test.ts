import * as T from 'three'
import { describe, expect, it, vi } from 'vitest'
import { Assembly } from '../engine/components/assembly'
import { buildDistribution } from '../engine/components/drivetrain'
import { buildHead } from '../engine/components/head'
import { buildLower } from '../engine/components/lower'
import { engineState } from '../engine/kinematics/mechanism'
import { cylinderIds, dimensions, mm, rodAdjustment } from '../engine/specifications/b4d'
import { defaultTiming, valveWindow } from '../engine/timing/cycle'

describe('integração entre simulação e geometria', () => {
  it('mantém os dois olhos de cada biela sobre os centros do pino e do moente', () => {
    const assembly = new Assembly()
    buildLower(assembly)
    const timing = { ...defaultTiming, rodLength: mm(121.5) }
    for (let angle = 0; angle <= 720; angle += 22.5) {
      const state = engineState(angle, timing)
      for (const part of assembly.parts) part.pose?.(part.object, state, timing)
      assembly.root.updateMatrixWorld(true)
      for (const id of cylinderIds) {
        const lookup = (key: string) => assembly.parts.find(part => part.info.id === key)!.object
        const rod = lookup(`rod-${id}`)
        const pin = lookup(`pin-${id}`)
        const small = rod.children[1].getWorldPosition(new T.Vector3())
        const crankY = state.cylinders[id - 1].crankY
        const crankZ = state.cylinders[id - 1].crankZ
        expect(small.distanceTo(pin.position)).toBeLessThan(1e-10)
        expect(rod.position.y).toBeCloseTo(crankY, 12)
        expect(rod.position.z).toBeCloseTo(crankZ, 12)
        expect(new T.Vector3(1, 0, 0).applyQuaternion(rod.quaternion).x).toBeCloseTo(1, 12)
      }
    }
  })

  it('mantém todos os elos e pinos da corrente nas dimensões da distribuição', () => {
    const assembly = new Assembly()
    buildDistribution(assembly)
    const chain = assembly.parts.find(part => part.info.id === 'chain')!
    for (let angle = 0; angle <= 720; angle += 36) {
      chain.pose?.(chain.object, engineState(angle, defaultTiming), defaultTiming)
      for (const child of chain.object.children as T.InstancedMesh[]) child.computeBoundingBox()
      const bounds = new T.Box3().setFromObject(chain.root)
      const size = bounds.getSize(new T.Vector3())
      expect(bounds.min.x).toBeGreaterThan(dimensions.timingX - mm(10))
      expect(bounds.max.x).toBeLessThan(dimensions.timingX + mm(10))
      expect(size.y).toBeLessThan(dimensions.camHeight + mm(60))
      expect(size.z).toBeLessThan(mm(163))
    }
  })

  it('move tuchos e válvulas no mesmo eixo e mantém as válvulas fora da coroa do pistão', () => {
    // The head builder uses a canvas only for lettering on the cover.
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillText() {} }) }) })
    try {
      const assembly = new Assembly()
      const updateLobes = buildHead(assembly)
      const valves = assembly.parts.filter(part => part.info.kind === 'intake' || part.info.kind === 'exhaust')
      const tappets = assembly.parts.filter(part => part.info.kind === 'tappet')
      expect(valves).toHaveLength(12)
      expect(tappets).toHaveLength(12)
      const timing = { ...defaultTiming, rodLength: mm(rodAdjustment.max), intakePhase: 30, exhaustPhase: -20, duration: 246, lift: mm(9) }
      updateLobes(timing)
      for (let angle = 0; angle <= 720; angle += 9) {
        const state = engineState(angle, timing)
        for (const part of valves) {
          const side = part.info.kind === 'intake' ? 'intake' : 'exhaust'
          const cylinder = state.cylinders[part.info.index! - 1]
          part.pose!(part.object, state, timing)
          const suffix = part.info.id.split('-').at(-1)
          const tappetId = ['tappet', cylinder.id, (side === 'intake' ? 'ADM ' : 'ESC ') + suffix].join('-')
          const tappet = tappets.find(candidate => candidate.info.id === tappetId)!
          tappet.pose!(tappet.object, state, timing)
          expect(tappet.object.position.distanceTo(part.object.position)).toBeLessThan(1e-10)
          expect(tappet.object.quaternion.dot(part.object.quaternion)).toBeCloseTo(1, 12)
          const bottom = new T.Box3().setFromObject(part.object, true).min.y
          expect(bottom - (cylinder.pinY + dimensions.crownAbovePin)).toBeGreaterThan(mm(.2))
        }
      }
      const center = valveWindow('intake', timing).center
      const open = engineState(center, timing)
      expect(open.cylinders[0].intake).toBeCloseTo(timing.lift, 12)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
