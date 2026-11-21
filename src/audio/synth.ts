import { specification, wrap } from '../engine/specifications/b4d'
import { firingInterval } from '../engine/timing/cycle'
import { exhaustPulse, noiseGenerator, pulseSpacing } from './impulse'

type Motion = {
  rpm: number
  load: number
  volume: number
  angle: number
  advance: number
}

const lookahead = .080
const startupLead = .029

export function createSynth() {
  let context: AudioContext | undefined
  let master: GainNode
  let exhaust: GainNode
  let exhaustFilter: BiquadFilterNode
  let intake: GainNode
  let intakeFilter: BiquadFilterNode
  let pulses: AudioBuffer[]
  let motion: Motion | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let nextPulse = 0
  let ignition = 0
  const active = new Set<AudioBufferSourceNode>()

  function prepare(ctx: AudioContext) {
    master = ctx.createGain()
    master.gain.value = 0
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -15
    limiter.knee.value = 13
    limiter.ratio.value = 3.4
    limiter.attack.value = .004
    limiter.release.value = .09
    master.connect(limiter).connect(ctx.destination)

    exhaust = ctx.createGain()
    exhaustFilter = ctx.createBiquadFilter()
    exhaustFilter.type = 'lowpass'
    exhaustFilter.Q.value = .54
    const dcBlocker = ctx.createBiquadFilter()
    dcBlocker.type = 'highpass'
    dcBlocker.frequency.value = 33
    dcBlocker.Q.value = .62
    exhaust.connect(exhaustFilter).connect(dcBlocker).connect(master)
    pulses = Array.from({ length: 3 }, (_, cylinder) => {
      const pulse = exhaustPulse(ctx.sampleRate, cylinder)
      const buffer = ctx.createBuffer(1, pulse.length, ctx.sampleRate)
      buffer.copyToChannel(pulse, 0)
      return buffer
    })

    const noise = noiseGenerator(17411)
    const air = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const channel = air.getChannelData(0)
    for (let i = 0; i < channel.length; i++) channel[i] = noise()
    const source = ctx.createBufferSource()
    source.buffer = air
    source.loop = true
    intake = ctx.createGain()
    intake.gain.value = 0
    intakeFilter = ctx.createBiquadFilter()
    intakeFilter.type = 'bandpass'
    intakeFilter.Q.value = .80
    source.connect(intakeFilter).connect(intake).connect(master)
    source.start()
  }

  function schedule() {
    const ctx = context
    const state = motion
    if (!ctx || ctx.state !== 'running' || !state) return
    const now = ctx.currentTime
    if (nextPulse < now) nextPulse = now + startupLead
    while (nextPulse <= now + lookahead) {
      const source = ctx.createBufferSource()
      source.buffer = pulses[wrap(ignition, 3)]
      source.connect(exhaust)
      active.add(source)
      source.onended = () => { active.delete(source); source.disconnect() }
      source.start(nextPulse)
      ignition++
      nextPulse += pulseSpacing(state.rpm)
    }
  }

  function silence() {
    motion = undefined
    if (timer != null) clearInterval(timer)
    timer = undefined
    if (!context || context.state === 'closed') return
    const now = context.currentTime
    master.gain.setTargetAtTime(0, now, .007)
    intake.gain.setTargetAtTime(0, now, .009)
    for (const source of active) source.stop(now + .022)
    active.clear()
  }

  return {
    async enable() {
      if (!context || context.state === 'closed') {
        context = new AudioContext()
        prepare(context)
      }
      if (context.state !== 'running') await context.resume()
    },
    play(state: Motion) {
      const ctx = context
      if (!ctx || ctx.state !== 'running') return
      const now = ctx.currentTime
      const speed = state.rpm / specification.rpmLimit
      const previous = motion
      motion = state
      if (!previous || previous.volume !== state.volume) {
        master.gain.setTargetAtTime(state.volume * .68, now, .026)
      }
      if (!previous || Math.abs(previous.rpm - state.rpm) >= 1 || Math.abs(previous.load - state.load) >= .001) {
        exhaust.gain.setTargetAtTime((.35 + state.load * .52) / Math.sqrt(1 + speed * 1.4), now, .045)
        exhaustFilter.frequency.setTargetAtTime(535 + 910 * speed + 770 * state.load, now, .058)
        intake.gain.setTargetAtTime(.009 + .016 * speed + .13 * state.load ** 2, now, .088)
        intakeFilter.frequency.setTargetAtTime(330 + 980 * speed + 360 * state.load, now, .070)
      }
      if (timer == null) {
        ignition = Math.ceil((state.angle + state.advance) / firingInterval)
        nextPulse = now + startupLead + (ignition * firingInterval - state.angle - state.advance) / (6 * state.rpm)
        timer = setInterval(schedule, 23)
        schedule()
      }
    },
    silence,
    dispose() {
      silence()
      if (context && context.state !== 'closed') void context.close().catch(() => undefined)
    },
  }
}
