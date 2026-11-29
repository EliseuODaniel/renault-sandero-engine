import { expect, it } from 'vitest'
import { Mesh, Points, Scene } from 'three'
import { createCurrent } from '../scene/effects/current'
import { createDriveFlows } from '../scene/effects/drive-flows'
import { createGases } from '../scene/effects/gases'
import { Assembly } from '../engine/components/assembly'
import { batteryCables, buildVehicle } from '../engine/components/vehicle'
import { advanceClip, clipProgress, cycleClip, driveClip } from '../engine/cycle-playback'
import { stepsFor } from '../engine/lessons'
import { engineState } from '../engine/kinematics/mechanism'
import { defaultTiming } from '../engine/timing/cycle'
import type { GuideVisual, SceneOptions } from '../scene/view'

it('repete cada etapa no cilindro escolhido e percorre a distância até a próxima', () => {
  const offset = 240
  for (let i = 0; i < 9; i++) {
    const clip = cycleClip(i, defaultTiming, offset, 0)
    expect(clip.start).toBe(cycleClip(i, defaultTiming, 0, 0).start + offset)
    expect(advanceClip(clip, 0, .1, true).angle).toBeLessThan(clip.start)
    const entry = advanceClip(clip, 0, 2, true)
    expect(entry.angle).toBe(clip.start)
    expect(advanceClip(clip, entry.angle, 2, false).angle).toBe(clip.end)
    const replay = advanceClip(clip, clip.end, .1, false)
    expect(replay.from).toBe(clip.start)
    expect(replay.angle).toBeGreaterThan(clip.start)
    expect(replay.angle).toBeLessThan(clip.end)
  }
})

it('anima e repete cada uma das 11 etapas de Da partida ao movimento com transição contínua', () => {
  const steps = stepsFor('drive', defaultTiming)
  expect(steps).toHaveLength(11)
  let previousEnd = 0
  for (let i = 0; i < steps.length; i++) {
    const clip = driveClip(i, defaultTiming, 0, previousEnd)
    expect(clip.end).toBeGreaterThan(clip.start)
    const stepForward = advanceClip(clip, clip.start, .4, false)
    expect(stepForward.angle).toBeGreaterThan(clip.start)
    expect(clipProgress(clip, stepForward.angle)).toBeGreaterThan(0)
    expect(clipProgress(clip, stepForward.angle)).toBeLessThan(1)
    const end = advanceClip(clip, clip.start, (clip.duration ?? 2.5) + .5, false)
    expect(end.angle).toBe(clip.end)
    const replay = advanceClip(clip, clip.end, .2, false)
    expect(replay.from).toBe(clip.start)
    expect(replay.angle).toBeGreaterThan(clip.start)
    expect(replay.angle).toBeLessThan(clip.end)
    previousEnd = clip.end
  }
})

it('exibe fluxos 3D, ponte de transição e sequência física de arranque, embreagem e semieixos', () => {
  const scene = new Scene()
  const flows = createDriveFlows(scene)
  const steps = stepsFor('drive', defaultTiming)
  const visualFor = (index: number, fromPrev = false): GuideVisual => {
    const d = steps[index].drive!
    return {
      stepIndex: index,
      flow: d.flow,
      focusParts: d.focusParts,
      revealParts: d.revealParts,
      starter: d.starter,
      clutch: d.clutch,
      axlesMoving: d.axlesMoving,
      fanMoving: d.fanMoving,
      current: d.current,
      cameraFocus: d.cameraFocus,
      transitionFrom: fromPrev ? steps[index - 1].drive!.handoffPoint : undefined,
      transitionTo: fromPrev ? d.handoffPoint : undefined,
    }
  }
  const group = scene.children[0]
  const visibleFlowMeshes = () => group.children.filter((node): node is Mesh => node instanceof Mesh && node.visible)

  // Step 10 (Chegar às rodas) lights up volumetric drivetrain tubes + arrows and shows bridge during transition.
  flows.update(45, { visual: visualFor(10, true), progress: .5, transition: .4, entering: true })
  expect(group.visible).toBe(true)
  expect(visibleFlowMeshes().length).toBeGreaterThanOrEqual(4)

  // Physical sequence on starter pinion, clutch displacement, and axle rotation.
  const assembly = new Assembly()
  buildVehicle(assembly)
  const starter = assembly.parts.find(p => p.info.kind === 'starter')!
  const clutch = assembly.parts.find(p => p.info.kind === 'clutch')!
  const axle1 = assembly.parts.find(p => p.info.id === 'axle-1')!
  const pinion = starter.object.children.find(child => child.children.length > 0)!
  const axleShaft = axle1.object.children[0]
  const state = engineState(90, defaultTiming)

  // Step 0 -> pinion advances; Step 1 -> engaged & spinning; Step 4 -> disengages after ignition.
  starter.pose?.(starter.object, state, defaultTiming, { visual: visualFor(0), progress: .05, transition: 1, entering: false })
  const retractedX = pinion.position.x
  starter.pose?.(starter.object, state, defaultTiming, { visual: visualFor(1), progress: .5, transition: 1, entering: false })
  const engagedX = pinion.position.x
  expect(engagedX).toBeLessThan(retractedX)
  expect(pinion.rotation.x).not.toBe(0)
  starter.pose?.(starter.object, state, defaultTiming, { visual: visualFor(4), progress: .9, transition: 1, entering: false })
  expect(pinion.position.x).toBeCloseTo(retractedX, 5)
  expect(pinion.rotation.x).toBe(0)

  // Step 8 -> clutch separates & stops; Step 9 -> closes & spins; Step 10 -> axles spin.
  clutch.pose?.(clutch.object, state, defaultTiming, { visual: visualFor(8), progress: .6, transition: 1, entering: false })
  expect(clutch.object.position.x).toBeGreaterThan(.015)
  expect(clutch.object.rotation.x).toBe(0)
  clutch.pose?.(clutch.object, state, defaultTiming, { visual: visualFor(9), progress: .9, transition: 1, entering: false })
  expect(clutch.object.position.x).toBeCloseTo(0, 5)
  expect(clutch.object.rotation.x).not.toBe(0)

  axle1.pose?.(axle1.object, state, defaultTiming, { visual: visualFor(8), progress: .5, transition: 1, entering: false })
  expect(axleShaft.rotation.x).toBe(0)
  axle1.pose?.(axle1.object, state, defaultTiming, { visual: visualFor(10), progress: .5, transition: 1, entering: false })
  expect(axleShaft.rotation.x).not.toBe(0)
})

it('mostra o sentido da corrente na partida e na recarga e move os pontos sobre os cabos', () => {
  const scene = new Scene()
  const update = createCurrent(scene)
  const circuit = scene.children[0]
  const visibleDots = () => circuit.children.filter((node): node is Points => node instanceof Points && node.visible)
  const firstPoint = (cloud: Points) => Array.from(cloud.geometry.getAttribute('position').array.slice(0, 3))
  update('start', 0)
  expect(visibleDots()).toHaveLength(3)
  const start = firstPoint(visibleDots()[0])
  start.forEach((v,i) => expect(v).toBeCloseTo(batteryCables.starter[0][i]))
  update('start', 20)
  expect(firstPoint(visibleDots()[0])).not.toEqual(start)
  update('charge', 0)
  expect(visibleDots()).toHaveLength(4)
  firstPoint(visibleDots()[0]).forEach((v,i) => expect(v).toBeCloseTo(batteryCables.alternator.at(-1)![i]))
  update(undefined, 0)
  expect(circuit.visible).toBe(false)
})

it('exibe fluxo de combustível até o motor e fumaça no escapamento em Sistemas + Raio X', () => {
  const scene = new Scene()
  const flows = createDriveFlows(scene)
  const gases = createGases(scene)
  const baseOptions: SceneOptions = {
    mode: 'xray', opacity: .26, explosion: 0, selected: 'fuelPump', cylinder: 1,
    labels: false, quality: 'auto', particles: .8, camera: 'vehicle', cameraRevision: 0,
    vehicleView: 'overview', vehicleScope: true, systemFlows: true,
  }
  const idleMotion = { progress: 0, transition: 1, entering: false }
  const state0 = engineState(20, defaultTiming)
  const state1 = engineState(140, defaultTiming)

  flows.update(state0.angle, idleMotion, baseOptions)
  gases.update(state0, defaultTiming, baseOptions, 1)

  const flowGroup = scene.getObjectByName('Fluxos do guia')!
  const visibleFlowMeshes = () => flowGroup.children.filter((node): node is Mesh => node instanceof Mesh && node.visible)
  expect(flowGroup.visible).toBe(true)
  expect(visibleFlowMeshes().length).toBeGreaterThanOrEqual(3)

  const pipeStream = scene.getObjectByName('vehicle-exhaust-stream') as Mesh
  const plume = scene.getObjectByName('tailpipe-smoke-plume') as Points
  expect(pipeStream.visible).toBe(true)
  expect(plume.visible).toBe(true)

  const plumeBefore = Array.from(plume.geometry.getAttribute('position').array.slice(0, 6))
  gases.update(state1, defaultTiming, baseOptions, 1)
  const plumeAfter = Array.from(plume.geometry.getAttribute('position').array.slice(0, 6))
  expect(plumeAfter).not.toEqual(plumeBefore)

  // Turning systemFlows off hides free-mode flows and tailpipe smoke cleanly.
  const disabled = { ...baseOptions, systemFlows: false }
  flows.update(state1.angle, idleMotion, disabled)
  gases.update(state1, defaultTiming, disabled, 1)
  expect(flowGroup.visible).toBe(false)
  expect(pipeStream.visible).toBe(false)
  expect(plume.visible).toBe(false)
})
