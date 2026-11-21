import { describe, expect, it } from 'vitest'
import { cadence, exhaustPulse, pulsePlaybackRate } from '../audio/impulse'
import { acousticLoad, advanceRevs, revTarget } from '../engine/kinematics/revs'
import { cylinderIds, specification as spec } from '../engine/specifications/b4d'
import { defaultTiming, exhaustEvents } from '../engine/timing/cycle'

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
    const pulse = exhaustPulse(1)
    for (const [rpm, frequency] of [[950, 23.75], [4000, 100], [6500, 162.5]]) {
      expect(cadence(rpm)).toBe(frequency)
      for (const sampleRate of [44100, 48000]) {
        const seconds = pulse.length / sampleRate
        expect(pulsePlaybackRate(rpm, seconds) / seconds).toBeCloseTo(frequency, 10)
      }
    }
  })

  it('gera um transiente de escape distinto para cada cilindro', () => {
    const peaks = cylinderIds.map(id => {
      const pulse = exhaustPulse(id)
      expect(pulse[0]).toBe(0)
      expect(Math.abs(pulse.at(-1)!)).toBeLessThan(.001)
      expect(Math.max(...pulse)).toBeGreaterThan(.25)
      return Math.max(...pulse)
    })
    expect(new Set(peaks).size).toBe(3)
  })

  it('emite uma vez por abertura de escape, sem duplicar limites entre quadros', () => {
    expect(exhaustEvents(0, 720, defaultTiming)).toEqual([
      { angle: 138, id: 1 }, { angle: 378, id: 2 }, { angle: 618, id: 3 },
    ])
    expect(exhaustEvents(137, 138, defaultTiming)).toEqual([{ angle: 138, id: 1 }])
    expect(exhaustEvents(138, 139, defaultTiming)).toEqual([])
    expect(exhaustEvents(618, 858, defaultTiming)).toEqual([{ angle: 858, id: 1 }])
    expect(exhaustEvents(100, 138, { ...defaultTiming, exhaustPhase: 15 })).toEqual([{ angle: 123, id: 1 }])
  })
})
