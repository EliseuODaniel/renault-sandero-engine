import { expect, it } from 'vitest'
import { Assembly } from '../engine/components/assembly'
import { buildVehicle } from '../engine/components/vehicle'
import {
  activeGearComponents,
  finalDriveRatio,
  forwardGears,
  gearboxKinematics,
  gearboxLayout,
  gearRadii,
  gears,
  reverseIdlerAxis,
  shifterLeverPose,
  transmissionMetrics,
} from '../engine/kinematics/transmission'
import { engineState } from '../engine/kinematics/mechanism'
import { stepsFor } from '../engine/lessons'
import { defaultTiming } from '../engine/timing/cycle'

it('alinha geometricamente os 5 pares de marchas e a 3ª engrenagem intermediária da ré', () => {
  for (const gear of forwardGears) {
    const { input, output } = gearRadii(gear)
    expect(input + output).toBeCloseTo(gearboxLayout.shaftDistance, 6)
    expect(output / input).toBeCloseTo(gear.ratio, 4)
  }
  // 5th gear is overdrive: input gear radius is strictly larger than output gear radius.
  const fifth = gearRadii(gears['5'])
  expect(fifth.input).toBeGreaterThan(fifth.output)

  // Reverse idler axis sits at exact tangent mesh distance to BOTH input and output reverse gears.
  const dIn = Math.hypot(reverseIdlerAxis.y - gearboxLayout.inputAxis.y, reverseIdlerAxis.z - gearboxLayout.inputAxis.z)
  const dOut = Math.hypot(reverseIdlerAxis.y - gearboxLayout.outputAxis.y, reverseIdlerAxis.z - gearboxLayout.outputAxis.z)
  expect(dIn).toBeCloseTo(gearboxLayout.reverseInputRadius + gearboxLayout.reverseIdlerRadius, 6)
  expect(dOut).toBeCloseTo(gearboxLayout.reverseOutputRadius + gearboxLayout.reverseIdlerRadius, 6)
})

it('inverte o sentido das rodas na Ré, para em Neutro e acelera da 1ª à 5ª (sobremarcha)', () => {
  const neutral = transmissionMetrics('N', 3500, 100)
  expect(neutral.wheelRpm).toBe(0)
  expect(neutral.speedKmh).toBe(0)
  expect(neutral.direction).toBe('neutral')

  const speeds = (['1', '2', '3', '4', '5'] as const).map(id => transmissionMetrics(id, 3500, 100))
  for (let i = 1; i < speeds.length; i++) {
    expect(speeds[i].speedKmh).toBeGreaterThan(speeds[i - 1].speedKmh)
    expect(speeds[i].wheelTorqueNm).toBeLessThan(speeds[i - 1].wheelTorqueNm)
    expect(speeds[i].direction).toBe('forward')
  }
  // 5th gear spins the output shaft faster than the engine (overdrive).
  expect(Math.abs(speeds[4].outputRpm)).toBeGreaterThan(3500)
  expect(speeds[0].totalRatio).toBeCloseTo(gears['1'].ratio * finalDriveRatio, 4)

  // Reverse spins output shaft and wheels in the opposite sign to forward gears.
  const rev = transmissionMetrics('R', 3500, 100)
  expect(rev.direction).toBe('reverse')
  expect(rev.wheelRpm).toBeLessThan(0)
  expect(rev.speedKmh).toBeLessThan(0)
  expect(Math.sign(rev.outputRpm)).toBe(-Math.sign(speeds[0].outputRpm))
})

it('anima embreagem, luvas sincronizadoras, intermediária da ré e semieixos durante a troca', () => {
  const midShift = gearboxKinematics(180, { gear: 'R', fromGear: '1', shiftProgress: .5 })
  expect(midShift.clutchOpen).toBe(1)

  const settled1 = gearboxKinematics(180, { gear: '1', shiftProgress: 1 })
  const settled5 = gearboxKinematics(180, { gear: '5', shiftProgress: 1 })
  const settledN = gearboxKinematics(180, { gear: 'N', shiftProgress: 1 })
  const settledR = gearboxKinematics(180, { gear: 'R', shiftProgress: 1 })

  expect(settled1.sleeves.s12).toBeLessThan(0)
  expect(settled1.reverseSlide).toBe(0)
  expect(settled5.sleeves.s5).toBeGreaterThan(0)
  expect(Math.abs(settled5.wheelRad)).toBeGreaterThan(Math.abs(settled1.wheelRad) * 4)
  expect(settledN.wheelRad).toBe(0)
  expect(settledR.reverseSlide).toBe(1)
  expect(settledR.idlerRad).not.toBe(0)
  expect(Math.sign(settledR.wheelRad)).toBe(-Math.sign(settled1.wheelRad))

  // Verify 3D assembly builds all internal gearbox components and rotates reverse idler + axles cleanly.
  const assembly = new Assembly()
  buildVehicle(assembly)
  for (const kind of ['inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential'] as const) {
    expect(assembly.parts.some(p => p.info.kind === kind), kind).toBe(true)
  }
  const idlerPart = assembly.parts.find(p => p.info.kind === 'reverseIdler')!
  const axle1 = assembly.parts.find(p => p.info.id === 'axle-1')!
  const state = engineState(180, defaultTiming)

  idlerPart.pose?.(idlerPart.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: '1', shiftProgress: 1 })
  const restX = idlerPart.object.children[1].position.x
  axle1.pose?.(axle1.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: '1', shiftProgress: 1 })
  const forwardAxleRot = axle1.object.children[0].rotation.x

  idlerPart.pose?.(idlerPart.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: 'R', shiftProgress: 1 })
  const engagedX = idlerPart.object.children[1].position.x
  axle1.pose?.(axle1.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: 'R', shiftProgress: 1 })
  const reverseAxleRot = axle1.object.children[0].rotation.x

  expect(engagedX).toBeLessThan(restX)
  expect(Math.sign(reverseAxleRot)).toBe(-Math.sign(forwardAxleRot))

  // Verify the 8-step Gearbox guided lesson covers N, 1..5, and R.
  const guideSteps = stepsFor('gearbox', defaultTiming)
  expect(guideSteps).toHaveLength(8)
  expect(guideSteps[0].drive?.gear).toBe('N')
  expect(guideSteps[7].drive?.gear).toBe('R')
})

it('isola apenas as engrenagens da marcha engatada e move a alavanca em H conectada ao câmbio', () => {
  expect(activeGearComponents('1')).toEqual({ forwardGear: '1', sleeve: '12', reverse: false, neutralDemo: false })
  expect(activeGearComponents('5')).toEqual({ forwardGear: '5', sleeve: '5', reverse: false, neutralDemo: false })
  expect(activeGearComponents('R')).toEqual({ forwardGear: undefined, sleeve: undefined, reverse: true, neutralDemo: false })
  expect(activeGearComponents('N').neutralDemo).toBe(true)

  const lever1 = shifterLeverPose({ gear: '1', shiftProgress: 1 })
  const leverR = shifterLeverPose({ gear: 'R', shiftProgress: 1 })
  const leverCross = shifterLeverPose({ gear: 'R', fromGear: '1', shiftProgress: .50 })
  expect(lever1).toEqual({ lateral: -1, foreAft: 1 })
  expect(leverR).toEqual({ lateral: 1, foreAft: -1 })
  expect(leverCross.foreAft).toBe(0)

  const assembly = new Assembly()
  buildVehicle(assembly)
  expect(assembly.parts.some(p => p.info.kind === 'gearShifter')).toBe(true)

  const state = engineState(120, defaultTiming)
  const synchro = assembly.parts.find(p => p.info.kind === 'synchro')!
  const reverseIdler = assembly.parts.find(p => p.info.kind === 'reverseIdler')!

  // In 1st gear isolated: only sleeve 1/2 stays visible, reverse idler hides!
  synchro.pose?.(synchro.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: '1', shiftProgress: 1, gearboxIsolateActive: true })
  reverseIdler.pose?.(reverseIdler.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: '1', shiftProgress: 1, gearboxIsolateActive: true })
  const visibleSleeves1 = synchro.object.children.slice(1).filter(c => c.visible)
  expect(visibleSleeves1).toHaveLength(1)
  expect(reverseIdler.object.children[1].visible).toBe(false)

  // In Reverse isolated: all 3 forward sleeves hide and reverse idler stays visible!
  synchro.pose?.(synchro.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: 'R', shiftProgress: 1, gearboxIsolateActive: true })
  reverseIdler.pose?.(reverseIdler.object, state, defaultTiming, { progress: 1, transition: 1, entering: false, gear: 'R', shiftProgress: 1, gearboxIsolateActive: true })
  const visibleSleevesR = synchro.object.children.slice(1).filter(c => c.visible)
  expect(visibleSleevesR).toHaveLength(0)
  expect(reverseIdler.object.children[1].visible).toBe(true)
})
