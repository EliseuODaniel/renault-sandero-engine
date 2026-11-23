import { expect, it } from 'vitest'
import { descriptions } from '../engine/components/catalog'
import { families, stepsFor } from '../engine/lessons'
import { defaultTiming, valveLift } from '../engine/timing/cycle'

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
