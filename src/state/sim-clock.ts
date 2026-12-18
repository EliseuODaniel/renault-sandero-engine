import { useSyncExternalStore } from 'react'

export type SimClockState = {
  angle: number
  liveRpm: number
  running: boolean
  speed: number
  targetRpm: number
  throttleDown: boolean
  brakeDown: boolean
  chassisTime: number
}

export type SimClockSnapshot = Readonly<SimClockState>

const NOTIFY_INTERVAL_SECONDS = 0.08 // ~12.5 Hz throttle for React UI updates
const INITIAL_RPM = 820
const MAX_RPM = 6200
const MIN_IDLE_RPM = 820

const INITIAL_STATE: SimClockState = {
  angle: 0,
  liveRpm: INITIAL_RPM,
  running: true,
  speed: 1,
  targetRpm: INITIAL_RPM,
  throttleDown: false,
  brakeDown: false,
  chassisTime: 0,
}

const state: SimClockState = { ...INITIAL_STATE }
let snapshot: SimClockSnapshot = { ...state }
let notifyAccumulator = 0
const listeners = new Set<() => void>()

function emit() {
  snapshot = { ...state }
  notifyAccumulator = 0
  for (const listener of listeners) listener()
}

function clampRpm(rpm: number): number {
  return Math.max(0, Math.min(MAX_RPM, rpm))
}

function wrapAngle(deg: number): number {
  const wrapped = deg % 720
  return wrapped < 0 ? wrapped + 720 : wrapped
}

export const simClock = {
  /** Direct synchronous read at 60fps for WebGL viewport without allocations. */
  getState(): Readonly<SimClockState> {
    return state
  },

  /** Stable immutable snapshot for React useSyncExternalStore. */
  getSnapshot(): SimClockSnapshot {
    return snapshot
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  /** Advances continuous simulation state inside the single viewport rAF loop. */
  tick(dtSeconds: number): void {
    const dt = Math.min(Math.max(dtSeconds, 0), 0.1)
    if (dt <= 0) return

    state.chassisTime += dt

    const desiredRpm = state.throttleDown
      ? Math.max(state.targetRpm, 4800)
      : state.brakeDown
        ? Math.min(state.targetRpm, MIN_IDLE_RPM)
        : state.targetRpm

    const responseRate = state.throttleDown ? 6.5 : state.brakeDown ? 8.0 : 4.5
    const alpha = 1 - Math.exp(-responseRate * dt)
    state.liveRpm = clampRpm(state.liveRpm + (desiredRpm - state.liveRpm) * alpha)

    if (state.running && state.liveRpm > 0 && state.speed > 0) {
      const degPerSecond = (state.liveRpm / 60) * 360 * state.speed
      state.angle = wrapAngle(state.angle + degPerSecond * dt)
    }

    notifyAccumulator += dt
    if (notifyAccumulator >= NOTIFY_INTERVAL_SECONDS) {
      emit()
    }
  },

  setRunning(v: boolean): void {
    if (state.running === v) return
    state.running = v
    emit()
  },

  setTargetRpm(rpm: number): void {
    const clamped = clampRpm(rpm)
    if (state.targetRpm === clamped) return
    state.targetRpm = clamped
    emit()
  },

  setSpeed(s: number): void {
    const clamped = Math.max(0, Math.min(4, s))
    if (state.speed === clamped) return
    state.speed = clamped
    emit()
  },

  setAngle(deg: number): void {
    const wrapped = wrapAngle(deg)
    if (state.angle === wrapped) return
    state.angle = wrapped
    emit()
  },

  setThrottleDown(v: boolean): void {
    if (state.throttleDown === v) return
    state.throttleDown = v
    emit()
  },

  setBrakeDown(v: boolean): void {
    if (state.brakeDown === v) return
    state.brakeDown = v
    emit()
  },

  reset(): void {
    Object.assign(state, INITIAL_STATE)
    emit()
  },
}

export function useSimClock(): SimClockSnapshot {
  return useSyncExternalStore(simClock.subscribe, simClock.getSnapshot, simClock.getSnapshot)
}
