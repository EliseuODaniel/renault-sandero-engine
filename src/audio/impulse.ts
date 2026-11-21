import { firingInterval } from '../engine/timing/cycle'

export const pulseSpacing = (rpm: number) => firingInterval / (6 * rpm)
export const exhaustPulseDuration = .073

export function noiseGenerator(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x80000000 - 1
  }
}

export function exhaustPulse(sampleRate: number, cylinder: number) {
  const samples = new Float32Array(Math.ceil(sampleRate * exhaustPulseDuration))
  const noise = noiseGenerator(413 + cylinder * 157)
  let previousNoise = 0
  const delay = cylinder * .00032
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate - delay
    if (t < 0) continue
    const onset = 1 - Math.exp(-t / .00072)
    const ending = Math.min(1, Math.max(0, (exhaustPulseDuration - i / sampleRate) / .011))
    const pressure = 1.15 * Math.exp(-t / .0034) - .47 * Math.exp(-t / .011)
    // Damped exhaust-body modes and the initial roughness of the gas release.
    const body = .63 * Math.sin(2 * Math.PI * 89 * t) * Math.exp(-t / .017)
      + .29 * Math.sin(2 * Math.PI * 173 * t) * Math.exp(-t / .011)
      + .15 * Math.sin(2 * Math.PI * 340 * t) * Math.exp(-t / .006)
    const white = noise()
    const grit = (white - previousNoise * .67) * .19 * Math.exp(-t / .004)
    previousNoise = white
    samples[i] = onset * ending * (pressure + body + grit) * [.91, 1, .95][cylinder]
  }
  return samples
}
