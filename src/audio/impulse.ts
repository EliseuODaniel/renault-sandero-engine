import type { CylinderId } from '../engine/specifications/b4d'
import { firingInterval } from '../engine/timing/cycle'

const samplesPerPulse = 2048

export const cadence = (rpm: number) => 6 * rpm / firingInterval
export const pulsePlaybackRate = (rpm: number, bufferDuration: number) => cadence(rpm) * bufferDuration

export function noiseGenerator(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x80000000 - 1
  }
}

// Shape of one blowdown pulse. Slow motion spaces the pulses out while
// retaining their short transients so each valve opening remains audible.
export function exhaustPulse(id: CylinderId) {
  const pulse = new Float32Array(samplesPerPulse)
  const strength = [.93, 1, .96][id - 1]
  for (let i = 0; i < samplesPerPulse; i++) {
    const phase = i / (samplesPerPulse - 1)
    const attack = 1 - Math.exp(-phase / (.015 + id * .003))
    const decay = 1.41 * Math.exp(-phase / .089) - .51 * Math.exp(-phase / .243)
    const tail = Math.min(1, (1 - phase) / .16)
    pulse[i] = strength * attack * decay * tail
  }
  return pulse
}
