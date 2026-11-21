import { describe, expect, it } from 'vitest'
import { chamberPressure } from '../engine/combustion/pressure'
import { cylinderState, effectiveCompressionRatio, engineState, pistonGeometry } from '../engine/kinematics/mechanism'
import { cylinderIds, dimensions, mm, pistonDimensions, rodAdjustment, specification, sweptVolume, wrap } from '../engine/specifications/b4d'
import { cams, defaultTiming, firingAngle, ignitionEvents, injectionPulse, intakeFlow, phaseAngle, valveLift, valveWindow } from '../engine/timing/cycle'
import { performanceAt } from '../engine/telemetry/performance'

describe('geometria mecânica do B4D HS', () => {
  it('produz curso de 84,1 mm, raio de 42,05 mm e cilindrada nominal', () => {
    expect(dimensions.crankRadius).toBeCloseTo(mm(42.05), 12)
    expect(pistonGeometry(0, defaultTiming.rodLength).drop).toBeCloseTo(0, 12)
    expect(pistonGeometry(180, defaultTiming.rodLength).drop).toBeCloseTo(mm(84.1), 12)
    expect(3 * sweptVolume * 1e6).toBeCloseTo(specification.displacementCm3, 0)
  })

  it('usa a referência dimensional do conjunto móvel e o avanço inicial do manual', () => {
    expect(dimensions.rodLength).toBeCloseTo(mm(123.4), 12)
    expect(pistonDimensions.diameter).toBeCloseTo(mm(70.94), 12)
    expect(pistonDimensions.pinDiameter).toBeCloseTo(mm(18), 12)
    expect(pistonDimensions.pinLength).toBeCloseTo(mm(48), 12)
    expect(defaultTiming.advance).toBe(5)
  })

  it('separa as três manivelas em 120 graus geométricos', () => {
    const atZero = engineState(0, defaultTiming)
    for (const c of atZero.cylinders) {
      const next = atZero.cylinders[c.id % 3]
      const dot = (c.crankY * next.crankY + c.crankZ * next.crankZ) / dimensions.crankRadius ** 2
      expect(Math.acos(dot) * 180 / Math.PI).toBeCloseTo(120, 9)
    }
  })

  it('mantém a biela conectada do moente ao pino ao longo de duas voltas', () => {
    for (const rodLength of [mm(rodAdjustment.min), defaultTiming.rodLength, mm(rodAdjustment.max)]) {
      for (let angle = 0; angle < 720; angle += 5) {
        const state = engineState(angle, { ...defaultTiming, rodLength })
        for (const c of state.cylinders) {
          expect(Math.hypot(c.pinY - c.crankY, c.crankZ)).toBeCloseTo(rodLength, 12)
        }
      }
    }
    expect(() => pistonGeometry(0, mm(30))).toThrow(RangeError)
  })

  it('deixa um ciclo completo a cada 720° e gira os comandos à metade do virabrequim', () => {
    const before = engineState(23, defaultTiming)
    const oneTurn = engineState(383, defaultTiming)
    const after = engineState(743, defaultTiming)
    expect(after.camAngle - before.camAngle).toBe(360)
    expect(oneTurn.cylinders[0].pinY).toBeCloseTo(before.cylinders[0].pinY, 12)
    expect(oneTurn.cylinders[0].stroke.name).toBe('Admissão')
    expect(after.cylinders).toEqual(before.cylinders)
  })
})

describe('quatro tempos e sincronismo', () => {
  it('dispara na ordem 1–2–3 com intervalo de 240° e cruza blocos de tempo sem duplicar eventos', () => {
    const advance = 12
    const events = ignitionEvents(-13, 950, advance)
    expect(events.map(e => e.id)).toEqual([1, 2, 3, 1, 2])
    expect(events.map(e => e.angle + advance)).toEqual([0, 240, 480, 720, 960])
    expect(events).toEqual([...ignitionEvents(-13, 228, advance), ...ignitionEvents(228, 950, advance)])
    for (const e of events) expect(phaseAngle(e.angle, e.id)).toBe(720 - advance)
  })

  it('abre em torno do centro de cada ressalto e aplica os parâmetros de fase e de abertura', () => {
    const timed = { ...defaultTiming, intakePhase: 19, exhaustPhase: -13, duration: 190, lift: mm(7) }
    for (const id of cylinderIds) {
      for (const [side, phase] of [['intake', timed.intakePhase], ['exhaust', timed.exhaustPhase]] as const) {
        const center = cams[side].center - phase
        const atCenter = cylinderState(center + firingAngle(id), id, timed)
        expect(atCenter[side]).toBeCloseTo(timed.lift, 12)
        expect(valveLift(center + timed.duration / 2, side, timed)).toBe(0)
        expect(valveLift(center - timed.duration / 2, side, timed)).toBe(0)
      }
      const compression = cylinderState(650 + firingAngle(id), id, timed)
      expect(compression.intake).toBe(0)
      expect(compression.exhaust).toBe(0)
    }
  })

  it('permanece contínuo nas bordas de fases e na passagem de 720° para 0°', () => {
    for (let angle = 0; angle <= 720; angle++) {
      const a = engineState(angle - .0001, defaultTiming)
      const b = engineState(wrap(angle + .0001, 720), defaultTiming)
      for (const [i, c] of a.cylinders.entries()) {
        const next = b.cylinders[i]
        expect(Math.abs(c.pinY - next.pinY)).toBeLessThan(3e-7)
        expect(Math.abs(c.intake - next.intake)).toBeLessThan(3e-7)
        expect(Math.abs(c.exhaust - next.exhaust)).toBeLessThan(3e-7)
        expect(Math.abs(chamberPressure(c, defaultTiming) - chamberPressure(next, defaultTiming))).toBeLessThan(.002)
      }
    }
  })

  it('movimenta o volume residual e a taxa de compressão quando se altera a biela', () => {
    const standard = cylinderState(0, 1)
    const short = { ...defaultTiming, rodLength: mm(rodAdjustment.min) }
    const long = { ...defaultTiming, rodLength: mm(rodAdjustment.max) }
    expect(effectiveCompressionRatio(defaultTiming.rodLength)).toBeCloseTo(12, 10)
    expect(effectiveCompressionRatio(short.rodLength)).toBeLessThan(12)
    expect(effectiveCompressionRatio(long.rodLength)).toBeGreaterThan(12)
    expect(cylinderState(0, 1, short).volume).toBeGreaterThan(standard.volume)
    expect(cylinderState(0, 1, long).volume).toBeLessThan(standard.volume)
    expect(cylinderState(180, 1, long).volume - cylinderState(0, 1, long).volume).toBeCloseTo(sweptVolume, 12)
  })

  it('inicia a descarga com a abertura de escape ainda na expansão e a compressão após fechar a admissão', () => {
    const early = { ...defaultTiming, exhaustPhase: 25 }
    const late = { ...defaultTiming, exhaustPhase: -18 }
    const pressure = (phase: number, timing = defaultTiming) => chamberPressure(cylinderState(phase, 1, timing), timing)
    const earlyOpen = valveWindow('exhaust', early).open
    const lateOpen = valveWindow('exhaust', late).open
    expect(earlyOpen).toBeLessThan(lateOpen)
    expect(lateOpen).toBeLessThan(180)
    const duringBlowdown = (earlyOpen + lateOpen) / 2
    expect(cylinderState(duringBlowdown, 1, early).exhaust).toBeGreaterThan(0)
    expect(cylinderState(duringBlowdown, 1, late).exhaust).toBe(0)
    expect(pressure(duringBlowdown, early)).toBeLessThan(pressure(duringBlowdown, late))
    const close = valveWindow('intake', defaultTiming).close
    expect(pressure(close)).toBeCloseTo(pressure(close - 2), 10)
    expect(pressure(close + 30)).toBeGreaterThan(pressure(close))
  })

  it('ilustra retorno de gases na sobreposição e antes do fechamento tardio da admissão', () => {
    const overlap = { ...defaultTiming, intakePhase: 20, exhaustPhase: -15 }
    expect(cylinderState(360, 1, overlap).intake).toBeGreaterThan(0)
    expect(cylinderState(360, 1, overlap).exhaust).toBeGreaterThan(0)
    expect(intakeFlow(360, overlap)).toBeLessThan(0)
    expect(intakeFlow(440, overlap)).toBeGreaterThan(0)
    expect(intakeFlow(540, defaultTiming)).toBe(0)
    expect(intakeFlow(554, defaultTiming)).toBeLessThan(0)
    expect(cylinderState(554, 1).intake).toBeGreaterThan(0)
  })

  it('tem um único pulso de injeção por cilindro, iniciado antes da abertura da admissão', () => {
    const open = valveWindow('intake', defaultTiming).open
    const pulse = (angle: number, cylinder: 1 | 2 | 3) => injectionPulse(phaseAngle(angle, cylinder), defaultTiming)
    const start = open - 27
    expect(cylinderState(start, 1).intake).toBe(0)
    expect(pulse(start, 1)).toBeGreaterThan(0)
    expect(pulse(start, 2)).toBe(0)
    expect(pulse(start + 240, 2)).toBeCloseTo(pulse(start, 1), 12)
    expect(pulse(start + 480, 3)).toBeCloseTo(pulse(start, 1), 12)
    expect(pulse(start + 720, 1)).toBeCloseTo(pulse(start, 1), 12)
    expect(pulse(open + 60, 1)).toBe(0)
  })

  it('atinge a razão nominal de volumes no ponto morto', () => {
    expect(cylinderState(180, 1).volume / cylinderState(0, 1).volume).toBeCloseTo(12, 12)
  })
})

it('usa os picos de catálogo e deriva potência do torque interpolado', () => {
  for (const fuel of ['ethanol', 'gasoline'] as const) {
    expect(performanceAt(3500, fuel).torque).toBeCloseTo(specification[fuel].torqueKgfM * 9.80665, 10)
    expect(performanceAt(6300, fuel).power).toBeCloseTo(specification[fuel].powerCv, 10)
  }
  expect(performanceAt(6000, 'ethanol').firingHz).toBe(150)
  expect(performanceAt(6000, 'ethanol').meanSpeed).toBeCloseTo(16.82, 8)
})
