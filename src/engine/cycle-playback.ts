import { burnDuration, injectionWindow, sparkDuration, valveWindow, type Timing } from './timing/cycle'

export type CycleClip = { start: number, end: number, entrySpeed: number }

export function cycleClip(index: number, timing: Timing, offset: number, position: number): CycleClip {
  const injection = injectionWindow(timing)
  const exhaust = 720 + valveWindow('exhaust', timing).open
  const ignition = 720 - timing.advance
  const windows = [
    [injection.start - 4, injection.start + injection.duration],
    [Math.max(365, valveWindow('intake', timing).open + 8), 535], [570, ignition - 4],
    [ignition - 3, ignition + sparkDuration + 3],
    [ignition + sparkDuration, ignition + burnDuration + 42],
    [exhaust - 26, exhaust], [exhaust, Math.max(898, exhaust + 5)], [898, 915], [915, 1065],
  ]
  const [a, b] = windows[index]
  const start = offset + a
  return { start, end: offset + b, entrySpeed: Math.max(30, Math.abs(position - start) / 1.2) }
}

// Bridges move to the new interval without teleporting. Only the replay seam
// resets the crank angle; audio is scheduled over the forward interval alone.
export function advanceClip(clip: CycleClip, position: number, seconds: number, entering: boolean) {
  if (entering) {
    const distance = clip.start - position
    const travel = clip.entrySpeed * seconds
    if (Math.abs(distance) > travel) return { angle: position + Math.sign(distance) * travel, entering: true, from: position }
    return { angle: clip.start, entering: false, from: clip.start }
  }
  const from = position >= clip.end ? clip.start : position
  return { angle: Math.min(clip.end, from + (clip.end - clip.start) * seconds / 1.6), entering: false, from }
}
