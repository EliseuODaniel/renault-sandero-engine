import { expect, it } from 'vitest'
import { descriptions } from '../engine/components/catalog'
import { families, stepsFor } from '../engine/lessons'
import { buildContextualStoryNote, resolveExplorationLevel, resolveStoryChapter, storyChapters } from '../engine/storytelling'
import { defaultFuel } from '../engine/telemetry/performance'
import { defaultTiming, valveLift } from '../engine/timing/cycle'
import type { SceneOptions } from '../scene/view'

it('inclui cada tipo de peça em uma família didática', () => {
  expect(families.flatMap(f => f.parts).sort()).toEqual(Object.keys(descriptions).sort())
})

it('compara o escape fechado, parcialmente aberto na descida e aberto no fundo', () => {
  for (const exhaustPhase of [-20, 0, 30]) {
    const timing = { ...defaultTiming, exhaustPhase }
    const [before, during, bottom] = stepsFor('cycle', timing).slice(5, 8)
    expect(valveLift(before.phase, 'exhaust', timing)).toBe(0)
    expect(valveLift(during.phase, 'exhaust', timing)).toBeGreaterThan(0)
    expect(during.phase).toBeLessThan(bottom.phase)
    expect(bottom.phase).toBe(180)
  }
})

it('define coreografia completa e sequência física consistente nas 11 etapas de Da partida ao movimento', () => {
  const steps = stepsFor('drive', defaultTiming)
  expect(steps).toHaveLength(11)
  for (const step of steps) {
    expect(step.drive).toBeDefined()
    expect(step.drive!.focusParts.length).toBeGreaterThan(0)
    expect(step.drive!.source.length).toBeGreaterThan(0)
    expect(step.drive!.pathLabel.length).toBeGreaterThan(0)
    expect(step.drive!.responder.length).toBeGreaterThan(0)
  }
  expect(steps[0].drive!.starter).toBe('engaging')
  expect(steps[1].drive!.starter).toBe('cranking')
  expect(steps[4].drive!.starter).toBe('disengaging')
  for (const step of steps.slice(5)) expect(step.drive!.starter).toBe('retracted')
  expect(steps[8].drive!.clutch).toBe('disengaging')
  expect(steps[9].drive!.clutch).toBe('engaging')
  expect(steps[10].drive!.axlesMoving).toBe(true)
})

it('define gasolina como combustível padrão e mapeia todos os modos, sistemas e guias no storytelling', () => {
  expect(defaultFuel).toBe('gasoline')
  expect(storyChapters).toHaveLength(8)

  const baseOptions: SceneOptions = {
    mode: 'cutaway',
    opacity: .26,
    explosion: .7,
    selected: 'piston-2',
    cylinder: 1,
    labels: false,
    quality: 'auto',
    particles: .8,
    camera: 'studio',
    cameraRevision: 0,
    vehicleView: 'overview',
    vehicleScope: false,
    systemFlows: true,
    gear: '1',
  }

  expect(resolveExplorationLevel({ ...baseOptions, vehicleScope: true })).toBe('car')
  expect(resolveExplorationLevel(baseOptions)).toBe('engine')
  expect(resolveExplorationLevel({ ...baseOptions, didactic: true })).toBe('cylinder')
  expect(resolveExplorationLevel({ ...baseOptions, mode: 'injection' })).toBe('cylinder')

  expect(resolveStoryChapter({ ...baseOptions, vehicleScope: true, mode: 'assembly', vehicleView: 'overview' }).id).toBe('car-overview')
  expect(resolveStoryChapter({ ...baseOptions, vehicleScope: true, vehicleView: 'electrical' }).id).toBe('electrical')
  expect(resolveStoryChapter({ ...baseOptions, vehicleScope: true, vehicleView: 'fuel' }).id).toBe('fuel-path')
  expect(resolveStoryChapter(baseOptions).id).toBe('engine-internals')
  expect(resolveStoryChapter({ ...baseOptions, didactic: true }).id).toBe('cylinder-intake-spark')
  expect(resolveStoryChapter({ ...baseOptions, didactic: true, oilHighlight: true }).id).toBe('cylinder-oil-exhaust')
  expect(resolveStoryChapter({ ...baseOptions, vehicleScope: true, vehicleView: 'drivetrain' }).id).toBe('transmission')
  expect(resolveStoryChapter({ ...baseOptions, vehicleScope: true, mode: 'xray', vehicleView: 'overview' }).id).toBe('full-drive')
  expect(resolveStoryChapter(baseOptions, { lesson: 'cycle', index: 3 }).id).toBe('cylinder-intake-spark')
  expect(resolveStoryChapter(baseOptions, { lesson: 'gearbox', index: 7 }).id).toBe('transmission')

  const note = buildContextualStoryNote({
    chapter: storyChapters[2],
    options: { ...baseOptions, vehicleScope: true, vehicleView: 'fuel' },
    fuel: defaultFuel,
    gear: '1',
    on: true,
    paused: false,
  })
  expect(note.toLowerCase()).toContain('gasolina')
})
