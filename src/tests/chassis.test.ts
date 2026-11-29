import { describe, expect, it } from 'vitest'
import { Assembly } from '../engine/components/assembly'
import { buildVehicle } from '../engine/components/vehicle'
import { brakeKinematics, exteriorDoorPose, steeringKinematics, suspensionKinematics } from '../engine/kinematics/chassis'

describe('chassis kinematics (brakes, steering, suspension & articulated panels)', () => {
  it('computes progressive braking, EBD rear cap, and ABS modulation', () => {
    const off = brakeKinematics(0, true, 0)
    expect(off.masterPressureBar).toBe(0)
    expect(off.absModulating).toBe(false)
    expect(off.wheelSpeedFactor).toBe(1)

    const hard = brakeKinematics(0.95, true, 0.02)
    expect(hard.absModulating).toBe(true)
    expect(hard.frontPressureBar).toBeGreaterThan(hard.rearPressureBar)
    expect(hard.rearPressureBar).toBeLessThanOrEqual(46.01)
    expect(hard.wheelSpeedFactor).toBeLessThan(0.25)

    const noAbs = brakeKinematics(0.95, false, 0.02)
    expect(noAbs.absModulating).toBe(false)
  })

  it('applies authentic Ackermann steering geometry and electro-hydraulic assist', () => {
    const straight = steeringKinematics(0)
    expect(straight.leftWheelRad).toBe(0)
    expect(straight.rightWheelRad).toBe(0)
    expect(straight.rackShiftX).toBe(0)
    expect(straight.turningRadiusM).toBe(Infinity)

    const left = steeringKinematics(30)
    expect(left.leftWheelRad).toBeGreaterThan(left.rightWheelRad) // inner (+X) wheel steers sharper!
    expect(left.rackShiftX).toBeLessThan(0)
    expect(left.pumpAssistBar).toBeGreaterThan(70)
    expect(left.turningRadiusM * 2).toBeGreaterThanOrEqual(10.6)

    const right = steeringKinematics(-30)
    expect(Math.abs(right.rightWheelRad)).toBeGreaterThan(Math.abs(right.leftWheelRad))
    expect(right.rackShiftX).toBeGreaterThan(0)
  })

  it('animates MacPherson & torsion-beam suspension bump with front-to-rear delay and articulated hinges', () => {
    const rest = suspensionKinematics(false, 1.5)
    expect(rest.frontCompressionM).toBe(0)
    expect(rest.frontSpringScale).toBe(1)

    const bump = suspensionKinematics(true, 0.4)
    expect(Math.abs(bump.frontCompressionM)).toBeGreaterThan(0)
    expect(bump.frontCompressionM).not.toBe(bump.rearCompressionM)

    const closed = exteriorDoorPose(false, false, false)
    expect(closed.hoodX).toBe(0)
    const open = exteriorDoorPose(true, true, true)
    expect(open.hoodX).toBeLessThan(0)
    expect(open.doorLeftY).toBeLessThan(0)
    expect(open.doorRightY).toBeGreaterThan(0)
    expect(open.bootX).toBeGreaterThan(0)
  })

  it('mounts engine bay, cabin interior, ABS brakes, MacPherson suspension, and steering parts in Assembly', () => {
    const assembly = new Assembly()
    buildVehicle(assembly)
    const kinds = new Set(assembly.parts.map(p => p.info.kind))
    for (const required of [
      'carBody', 'carEngineBay', 'carInterior', 'carWheels',
      'brakeBooster', 'absModule', 'brakeLines', 'frontBrakes', 'rearBrakes',
      'frontSuspension', 'rearSuspension', 'steeringSystem',
    ] as const) {
      expect(kinds.has(required)).toBe(true)
    }
  })
})
