import { describe, expect, it } from 'vitest'
import { exhaustPulse, exhaustPulseDuration, pulseSpacing } from '../audio/impulse'
import { acousticLoad, advanceRevs, revTarget } from '../engine/kinematics/revs'
import { specification as spec } from '../engine/specifications/b4d'

describe('aceleração livre', () => {
  it('usa marcha lenta no mínimo e sobe progressivamente com o pedal pressionado', () => {
    expect(revTarget(0, false)).toBe(spec.idleRpm)
    expect(revTarget(2450, false)).toBe(2450)
    expect(revTarget(2450, true)).toBe(spec.rpmLimit)
    const afterOneFrame = advanceRevs(spec.idleRpm, spec.rpmLimit, 1 / 60)
    expect(afterOneFrame).toBeGreaterThan(spec.idleRpm)
    expect(afterOneFrame).toBeLessThan(spec.rpmLimit)
    expect(advanceRevs(afterOneFrame, spec.rpmLimit, .5)).toBeGreaterThan(afterOneFrame)
  })

  it('desacelera até a rotação pedida sem saltos, inclusive ao largar o pedal', () => {
    const target = revTarget(2200, false)
    const coast = advanceRevs(4700, target, .3)
    expect(coast).toBeGreaterThan(target)
    expect(coast).toBeLessThan(4700)
    expect(advanceRevs(coast, target, 8)).toBe(target)
    expect(advanceRevs(950, 4000, .1)).toBeCloseTo(
      advanceRevs(advanceRevs(950, 4000, .043), 4000, .057), 9,
    )
    expect(acousticLoad(4700, target)).toBe(0)
    expect(acousticLoad(2300, spec.rpmLimit)).toBeGreaterThan(acousticLoad(spec.rpmLimit, spec.rpmLimit))
  })
})

describe('síntese acústica', () => {
  it('mantém três pulsos a cada 720° e eleva a cadência com o giro', () => {
    expect(1 / pulseSpacing(950)).toBeCloseTo(23.75, 10)
    expect(1 / pulseSpacing(4000)).toBeCloseTo(100, 10)
    expect(1 / pulseSpacing(spec.rpmLimit)).toBeCloseTo(162.5, 10)
  })

  it('gera pulsos amortecidos com transientes distintos para cada cilindro', () => {
    const rate = 48000
    const [a, b, c] = [0, 1, 2].map(id => exhaustPulse(rate, id))
    expect(a).toHaveLength(Math.ceil(rate * exhaustPulseDuration))
    expect(a[0]).toBe(0)
    expect(a.every(Number.isFinite)).toBe(true)
    expect(Math.max(...a)).toBeGreaterThan(.4)
    expect(Math.min(...a)).toBeLessThan(-.3)
    expect(Math.abs(a.at(-1)!)).toBeLessThan(.002)
    expect(a).not.toEqual(b)
    expect(b).not.toEqual(c)
  })
})
