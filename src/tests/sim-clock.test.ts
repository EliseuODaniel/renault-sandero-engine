import { beforeEach, describe, expect, it, vi } from 'vitest'
import { simClock } from '../state/sim-clock'

describe('simClock', () => {
  beforeEach(() => {
    simClock.reset()
  })

  it('avança angle e chassisTime a cada tick sem notificar React antes do throttle (~80 ms)', () => {
    const listener = vi.fn()
    const unsubscribe = simClock.subscribe(listener)

    try {
      simClock.setRunning(true)
      listener.mockClear()

      const initialSnapshot = simClock.getSnapshot()
      simClock.tick(0.016)

      const live = simClock.getState()
      expect(live.angle).toBeGreaterThan(0)
      expect(live.chassisTime).toBeCloseTo(0.016, 6)
      expect(listener).not.toHaveBeenCalled()
      expect(simClock.getSnapshot()).toBe(initialSnapshot)
    } finally {
      unsubscribe()
    }
  })

  it('notifica listeners com novo snapshot após acumular >= 0.08s', () => {
    const listener = vi.fn()
    const unsubscribe = simClock.subscribe(listener)

    try {
      const beforeSnapshot = simClock.getSnapshot()

      // 4 frames de 16 ms = 64 ms (< 80 ms): ainda não notifica
      for (let i = 0; i < 4; i++) {
        simClock.tick(0.016)
      }
      expect(listener).not.toHaveBeenCalled()
      expect(simClock.getSnapshot()).toBe(beforeSnapshot)

      // 5º frame completa 80 ms (>= 0.08 s): emite novo snapshot
      simClock.tick(0.016)
      expect(listener).toHaveBeenCalledTimes(1)

      const afterSnapshot = simClock.getSnapshot()
      expect(afterSnapshot).not.toBe(beforeSnapshot)
      expect(afterSnapshot.chassisTime).toBeCloseTo(0.08, 6)
      expect(afterSnapshot.angle).toBeCloseTo(simClock.getState().angle, 6)
      expect(afterSnapshot.liveRpm).toBeCloseTo(simClock.getState().liveRpm, 6)
    } finally {
      unsubscribe()
    }
  })

  it('notifica imediatamente em mudanças discretas (setRunning, setTargetRpm, setAngle, reset)', () => {
    const listener = vi.fn()
    const unsubscribe = simClock.subscribe(listener)

    try {
      simClock.setRunning(false)
      expect(listener).toHaveBeenCalledTimes(1)
      expect(simClock.getSnapshot().running).toBe(false)

      simClock.setTargetRpm(3200)
      expect(listener).toHaveBeenCalledTimes(2)
      expect(simClock.getSnapshot().targetRpm).toBe(3200)

      simClock.setAngle(180)
      expect(listener).toHaveBeenCalledTimes(3)
      expect(simClock.getSnapshot().angle).toBe(180)

      simClock.reset()
      expect(listener).toHaveBeenCalledTimes(4)
      expect(simClock.getSnapshot().running).toBe(true)
      expect(simClock.getSnapshot().targetRpm).toBe(820)
      expect(simClock.getSnapshot().angle).toBe(0)
      expect(simClock.getSnapshot().chassisTime).toBe(0)
    } finally {
      unsubscribe()
    }
  })
})
