import { afterEach, describe, expect, it, vi } from 'vitest'
import { dtcCatalog } from '../data/diagnostics/dtc-catalog'
import { diagnosticTreesP1 } from '../data/diagnostics/trees-p1'
import { diagnosticTreesP2 } from '../data/diagnostics/trees-p2'
import { repairGuidesP1 } from '../data/guides/diy-p1'
import { repairGuidesP2 } from '../data/guides/diy-p2'
import { causalChains } from '../data/learning/causal-chains'
import { spatialQuizzes } from '../data/learning/spatial-quizzes'
import { fuseSlots } from '../data/reference/fuses'
import { maintenancePlan } from '../data/reference/maintenance-plan'
import { quickLocatePoints } from '../data/reference/quick-locate'
import type { DiagnosticTree } from '../data/schema'
import { Assembly } from '../engine/components/assembly'
import { buildDistribution } from '../engine/components/drivetrain'
import { buildExterior } from '../engine/components/exterior'
import { buildHead } from '../engine/components/head'
import { buildLower } from '../engine/components/lower'
import { buildVehicle } from '../engine/components/vehicle'
import { finalDriveRatio, gears } from '../engine/kinematics/transmission'
import { stepsFor } from '../engine/lessons'
import { defaultTiming } from '../engine/timing/cycle'

function assembledVehicle(): Assembly {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillText() {} }) }) })
  const assembly = new Assembly()
  buildLower(assembly)
  buildHead(assembly)
  buildDistribution(assembly)
  buildExterior(assembly)
  buildVehicle(assembly)
  return assembly
}

function hasCycle(tree: DiagnosticTree): boolean {
  const state = new Map<string, 'visiting' | 'visited'>()

  function dfs(nodeId: string): boolean {
    const current = state.get(nodeId)
    if (current === 'visiting') return true
    if (current === 'visited') return false

    state.set(nodeId, 'visiting')
    const node = tree.nodes[nodeId]
    if (node?.branches) {
      for (const branch of node.branches) {
        if (dfs(branch.nextNodeId)) return true
      }
    }
    state.set(nodeId, 'visited')
    return false
  }

  for (const nodeId of Object.keys(tree.nodes)) {
    if (dfs(nodeId)) return true
  }
  return false
}

afterEach(() => vi.unstubAllGlobals())

describe('contratos de dados do Sandero 1.0 SCe 2018', () => {
  const allTrees = [...diagnosticTreesP1, ...diagnosticTreesP2]
  const allGuides = [...repairGuidesP1, ...repairGuidesP2]

  it('valida que 100% dos PartKind referenciados nos dados existem no Assembly', () => {
    const assembly = assembledVehicle()
    const assemblyKinds = new Set(assembly.parts.map(part => part.info.kind))

    for (const item of maintenancePlan) {
      for (const kind of item.partKinds) {
        expect(assemblyKinds.has(kind), `maintenancePlan[${item.id}].partKinds -> ${kind}`).toBe(true)
      }
    }

    for (const slot of fuseSlots) {
      expect(assemblyKinds.has(slot.anchorPart), `fuseSlots[${slot.id}].anchorPart -> ${slot.anchorPart}`).toBe(true)
      for (const kind of slot.relatedParts) {
        expect(assemblyKinds.has(kind), `fuseSlots[${slot.id}].relatedParts -> ${kind}`).toBe(true)
      }
    }

    for (const point of quickLocatePoints) {
      expect(assemblyKinds.has(point.partKind), `quickLocatePoints[${point.id}].partKind -> ${point.partKind}`).toBe(true)
      for (const kind of point.occludersToGhost ?? []) {
        expect(assemblyKinds.has(kind), `quickLocatePoints[${point.id}].occludersToGhost -> ${kind}`).toBe(true)
      }
    }

    for (const dtc of dtcCatalog) {
      for (const kind of dtc.relatedParts) {
        expect(assemblyKinds.has(kind), `dtcCatalog[${dtc.code}].relatedParts -> ${kind}`).toBe(true)
      }
    }

    for (const tree of allTrees) {
      for (const hypothesis of tree.hypotheses) {
        expect(
          assemblyKinds.has(hypothesis.partKind),
          `diagnosticTree[${tree.id}].hypotheses[${hypothesis.rank}] -> ${hypothesis.partKind}`,
        ).toBe(true)
      }
      for (const [nodeId, node] of Object.entries(tree.nodes)) {
        for (const kind of node.focusParts) {
          expect(
            assemblyKinds.has(kind),
            `diagnosticTree[${tree.id}].nodes[${nodeId}].focusParts -> ${kind}`,
          ).toBe(true)
        }
      }
    }

    for (const guide of allGuides) {
      for (const [idx, step] of guide.steps.entries()) {
        for (const kind of step.partKinds) {
          expect(
            assemblyKinds.has(kind),
            `repairGuide[${guide.id}].steps[${idx}].partKinds -> ${kind}`,
          ).toBe(true)
        }
      }
    }

    for (const chain of causalChains) {
      for (const [idx, step] of chain.steps.entries()) {
        for (const kind of step.partKinds) {
          expect(
            assemblyKinds.has(kind),
            `causalChains[${chain.id}].steps[${idx}].partKinds -> ${kind}`,
          ).toBe(true)
        }
      }
    }

    for (const quiz of spatialQuizzes) {
      for (const kind of quiz.answerPartKinds) {
        expect(
          assemblyKinds.has(kind),
          `spatialQuizzes[${quiz.id}].answerPartKinds -> ${kind}`,
        ).toBe(true)
      }
    }
  })

  it('valida integridade estrutural, aciclicidade e safetyWarning das 10 árvores de diagnóstico', () => {
    expect(allTrees).toHaveLength(10)

    for (const tree of allTrees) {
      expect(tree.nodes[tree.entryNodeId], `entryNodeId inválido em ${tree.id}: ${tree.entryNodeId}`).toBeDefined()

      for (const [nodeId, node] of Object.entries(tree.nodes)) {
        for (const branch of node.branches ?? []) {
          expect(
            tree.nodes[branch.nextNodeId],
            `branch.nextNodeId inexistente em ${tree.id}.${nodeId} -> ${branch.nextNodeId}`,
          ).toBeDefined()
        }

        if (node.safetyGate === 'shop-only') {
          expect(
            node.safetyWarning?.trim().length ?? 0,
            `nó shop-only sem safetyWarning em ${tree.id}.${nodeId}`,
          ).toBeGreaterThan(0)
        }
      }

      expect(hasCycle(tree), `ciclo infinito detectado na árvore ${tree.id}`).toBe(false)
    }
  })

  it('valida que todos os 6 guias DIY existem e toda referência de guia nas árvores e manutenção é válida', () => {
    expect(allGuides).toHaveLength(6)
    const guideIds = new Set(allGuides.map(guide => guide.id))

    for (const tree of allTrees) {
      for (const [nodeId, node] of Object.entries(tree.nodes)) {
        if (node.repairGuideId) {
          expect(
            guideIds.has(node.repairGuideId),
            `diagnosticTree[${tree.id}].nodes[${nodeId}].repairGuideId inválido: ${node.repairGuideId}`,
          ).toBe(true)
        }
      }
    }

    for (const item of maintenancePlan) {
      if (item.guideId) {
        expect(
          guideIds.has(item.guideId),
          `maintenancePlan[${item.id}].guideId inválido: ${item.guideId}`,
        ).toBe(true)
      }
    }
  })

  it('valida que todo dtc.diagnosticTreeId em dtcCatalog existe nas 10 árvores', () => {
    const treeIds = new Set(allTrees.map(tree => tree.id))

    for (const dtc of dtcCatalog) {
      expect(
        treeIds.has(dtc.diagnosticTreeId),
        `dtcCatalog[${dtc.code}].diagnosticTreeId inválido: ${dtc.diagnosticTreeId}`,
      ).toBe(true)
    }
  })

  it('garante que lessons.ts (gearbox) bate com as relações reais de transmission.ts (JH3)', () => {
    const fmt = (n: number) => n.toFixed(2).replace('.', ',')
    const expectedRatios = [
      fmt(gears['1'].ratio),
      fmt(gears['2'].ratio),
      fmt(gears['3'].ratio),
      fmt(gears['4'].ratio),
      fmt(gears['5'].ratio),
      fmt(Math.abs(gears.R.ratio)),
      fmt(finalDriveRatio),
    ]

    expect(expectedRatios).toEqual(['4,09', '2,24', '1,39', '1,03', '0,82', '3,53', '4,93'])

    const gearboxText = stepsFor('gearbox', defaultTiming)
      .map(step => step.text)
      .join(' ')

    for (const ratio of expectedRatios) {
      expect(gearboxText, `relação JH3 ausente em lessons.ts (gearbox): ${ratio}`).toContain(ratio)
    }
  })

  it('valida que todo FuseSlot com kind === "fuse" possui amperagem DIN válida', () => {
    const validDinAmps = new Set([5, 10, 15, 20, 25, 30, 40])

    for (const slot of fuseSlots) {
      if (slot.kind === 'fuse') {
        expect(
          slot.amps !== undefined && validDinAmps.has(slot.amps),
          `fuseSlots[${slot.id}] (${slot.code}) com amperagem DIN inválida: ${String(slot.amps)}`,
        ).toBe(true)
      }
    }
  })
})
