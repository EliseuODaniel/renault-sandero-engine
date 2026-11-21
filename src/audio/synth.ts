import { cylinderIds, specification } from '../engine/specifications/b4d'
import { exhaustEvents, type Timing } from '../engine/timing/cycle'
import { exhaustPulse, noiseGenerator, pulsePlaybackRate } from './impulse'

type Motion = {
  rpm: number
  load: number
  volume: number
  from: number
  angle: number
  elapsed: number
  frameTime: number
  rate: number
  timing: Timing
}

export function createSynth() {
  let context: AudioContext | undefined
  let master: GainNode
  let exhaust: GainNode
  let exhaustFilter: BiquadFilterNode
  let intake: GainNode
  let intakeFilter: BiquadFilterNode
  let pulses: AudioBuffer[]
  let motion: Motion | undefined
  let clockOffset: number | undefined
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
    const exhaustHighpass = ctx.createBiquadFilter()
    exhaustHighpass.type = 'highpass'
    exhaustHighpass.frequency.value = 32
    exhaustHighpass.Q.value = .65
    const pipe = ctx.createBiquadFilter()
    pipe.type = 'peaking'
    pipe.frequency.value = 116
    pipe.Q.value = .83
    pipe.gain.value = 4.5
    exhaust.connect(exhaustFilter).connect(exhaustHighpass).connect(pipe).connect(master)

    pulses = cylinderIds.map(id => {
      const wave = exhaustPulse(id)
      const buffer = ctx.createBuffer(1, wave.length, ctx.sampleRate)
      buffer.copyToChannel(wave, 0)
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
    intakeFilter.Q.value = .62
    source.connect(intakeFilter).connect(intake).connect(master)
    source.start()
  }

  function silence() {
    motion = undefined
    clockOffset = undefined
    if (!context || context.state === 'closed') return
    const now = context.currentTime
    master.gain.setTargetAtTime(0, now, .004)
    for (const source of active) source.stop(now + .014)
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
      const speed = Math.min(1, state.rpm / specification.rpmLimit)
      const previous = motion
      motion = state
      if (!previous || previous.volume !== state.volume) {
        master.gain.setTargetAtTime(state.volume * .86, now, .020)
      }
      if (previous?.rpm !== state.rpm || previous.load !== state.load || previous.rate !== state.rate) {
        exhaust.gain.setTargetAtTime(.47 + .16 * speed + .45 * state.load, now, .040)
        exhaustFilter.frequency.setTargetAtTime(340 + 1120 * speed + 620 * state.load, now, .040)
        intake.gain.setTargetAtTime(state.rate === 1 ? .006 + .014 * speed + .085 * state.load ** 2 : 0, now, .038)
        intakeFilter.frequency.setTargetAtTime(410 + 880 * speed + 440 * state.load, now, .048)
      }

      // Recover sub-frame spacing at full speed without an independent pulse
      // clock. Smoothing the clock offset rejects Web Audio render-quantum jitter.
      const offset = now - performance.now() / 1000
      clockOffset = clockOffset == null ? offset : clockOffset + .05 * (offset - clockOffset)
      const frameEnd = state.frameTime / 1000 + clockOffset
      for (const event of exhaustEvents(state.from, state.angle, state.timing)) {
        const remaining = state.elapsed * (state.angle - event.angle) / (state.angle - state.from)
        const start = state.rate === 1 ? Math.max(now, frameEnd + .045 - remaining) : now
        const source = ctx.createBufferSource()
        source.buffer = pulses[event.id - 1]
        source.playbackRate.value = pulsePlaybackRate(state.rpm, source.buffer.duration)
        source.connect(exhaust)
        active.add(source)
        source.onended = () => { active.delete(source); source.disconnect() }
        source.start(start)
      }
    },
    silence,
    dispose() {
      silence()
      if (context && context.state !== 'closed') void context.close().catch(() => undefined)
    },
  }
}
