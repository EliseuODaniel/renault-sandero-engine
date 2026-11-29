import * as T from 'three'
import { expect, it } from 'vitest'
import { injectorLine } from '../engine/components/fuel-layout'
import { engineState } from '../engine/kinematics/mechanism'
import { cylinderIds, deck, valveSeat } from '../engine/specifications/b4d'
import { defaultTiming, firingAngle, injectionPulse, injectionWindow, phaseAngle, valveWindow } from '../engine/timing/cycle'
import { createFuelSpray } from '../scene/effects/fuel'
import { createGases } from '../scene/effects/gases'
import type { SceneOptions } from '../scene/view'

it('emite um único jato por vez, da ponta do injetor para o duto a montante das válvulas', () => {
  const scene = new T.Scene()
  const effect = createFuelSpray(scene)
  const jets = scene.children.filter((child): child is T.Points => child instanceof T.Points && child.name === 'port-spray')
  const mixtures = scene.children.filter((child): child is T.Points => child instanceof T.Points && child.name === 'intake-mixture')
  const { start, duration } = injectionWindow(defaultTiming)
  const options: SceneOptions = { mode: 'injection', cylinder: 1, opacity: .2, explosion: 0, selected: '',
    labels: false, quality: 'auto', particles: 1, camera: 'fuel', cameraRevision: 0, vehicleView: 'overview', vehicleScope: false }
  expect(jets).toHaveLength(3)
  for (const id of cylinderIds) {
    effect.update(engineState(firingAngle(id) + start + duration / 2, defaultTiming),
      defaultTiming, { ...options, cylinder: id }, 1)
    expect(jets.filter(jet => jet.visible)).toEqual([jets[id - 1]])
    const spray = jets[id - 1].geometry.getAttribute('position')
    const { nozzle, throat } = injectorLine(id)
    for (let i = 0; i < spray.count; i++) {
      expect(spray.getZ(i)).toBeGreaterThan(valveSeat.sideOffset)
      expect(spray.getZ(i)).toBeLessThan(nozzle.z + .001)
      expect(spray.getY(i)).toBeGreaterThan(valveSeat.height)
      expect(Math.abs(spray.getX(i) - throat.x)).toBeLessThan(.006)
    }
  }
  effect.update(engineState(0, defaultTiming), defaultTiming, options, 1)
  expect(jets.some(jet => jet.visible)).toBe(false)
  expect(mixtures.some(mixture => mixture.visible)).toBe(false)
  effect.update(engineState(start + duration / 2, defaultTiming), defaultTiming, { ...options, mode: 'combustion' }, 1)
  expect(jets.some(jet => jet.visible)).toBe(false)
  for (const id of cylinderIds) {
    const phase = valveWindow('intake', defaultTiming).center
    expect(injectionPulse(phase, defaultTiming)).toBe(0)
    effect.update(engineState(firingAngle(id) + phase, defaultTiming),
      defaultTiming, { ...options, cylinder: id }, 1)
    expect(jets.some(jet => jet.visible)).toBe(false)
    expect(mixtures.filter(mixture => mixture.visible)).toEqual([mixtures[id - 1]])
    const charge = mixtures[id - 1].geometry.getAttribute('position')
    const entered = Array.from({ length: charge.count }, (_, i) => charge.getY(i))
    expect(Math.min(...entered)).toBeLessThan(deck)
  }
})

it('repete uma janela de injeção por cilindro a cada duas voltas do virabrequim', () => {
  for (const id of cylinderIds) {
    const transitions: number[] = []
    let previous = injectionPulse(phaseAngle(-1, id), defaultTiming)
    for (let angle = 0; angle < 1440; angle++) {
      const current = injectionPulse(phaseAngle(angle, id), defaultTiming)
      if (previous === 0 && current > 0) transitions.push(angle)
      previous = current
    }
    expect(transitions).toHaveLength(2)
    expect(transitions[1] - transitions[0]).toBe(720)
  }
})

it('oculta completamente fluxos de gases e combustível quando gasFuelFlows está desligado', () => {
  const scene = new T.Scene()
  const fuel = createFuelSpray(scene)
  const gases = createGases(scene)
  const { start, duration } = injectionWindow(defaultTiming)
  const state = engineState(firingAngle(1) + start + duration / 2, defaultTiming)
  const options: SceneOptions = {
    mode: 'cutaway', cylinder: 1, opacity: .2, explosion: 0, selected: '',
    labels: false, quality: 'auto', particles: 1, camera: 'fuel', cameraRevision: 0,
    vehicleView: 'overview', vehicleScope: false, gasFuelFlows: true,
  }
  fuel.update(state, defaultTiming, options, 1)
  gases.update(state, defaultTiming, options, 1)
  const jets = scene.children.filter((child): child is T.Points => child instanceof T.Points && child.name === 'port-spray')
  const gasCloud = scene.getObjectByName('cylinder-gases')!
  expect(jets.some(jet => jet.visible)).toBe(true)
  expect(gasCloud.visible).toBe(true)

  fuel.update(state, defaultTiming, { ...options, gasFuelFlows: false }, 1)
  gases.update(state, defaultTiming, { ...options, gasFuelFlows: false }, 1)
  expect(jets.some(jet => jet.visible)).toBe(false)
  expect(gasCloud.visible).toBe(false)
})
