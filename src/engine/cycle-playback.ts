import { burnDuration, injectionWindow, sparkDuration, valveWindow, type Timing } from './timing/cycle'

export type CycleClip = { start: number, end: number, entrySpeed: number, duration?: number }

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

export function driveClip(index: number, timing: Timing, offset: number, position: number): CycleClip {
  const injection = injectionWindow(timing)
  const intake = valveWindow('intake', timing)
  const ignition = 720 - timing.advance
  // Progressive monotonic intervals across the 11 steps so advancing flows forward
  // smoothly in crank angle without jarring reversals.
  const windows: readonly [number, number, number][] = [
    [0, 48, 2.2],                                                   // 0 Alimentar a partida: corrente e avanço do pinhão
    [48, 228, 2.4],                                                 // 1 Começar a girar: pinhão gira volante e virabrequim
    [Math.max(365, intake.open + 4), 535, 2.6],                     // 2 Admitir ar: pistão desce e ar atravessa o filtro até as válvulas
    [injection.start - 6, injection.start + injection.duration + 18, 2.5], // 3 Fornecer combustível: bomba → linha → flauta → injetor
    [ignition - 3, ignition + burnDuration + 76, 2.7],              // 4 Produzir trabalho: queima empurra pistão e arranque desengata
    [820, 1020, 2.6],                                               // 5 Lubrificar: bomba envia óleo pressurizado aos mancais
    [1020, 1260, 2.8],                                              // 6 Retirar calor: termostática abre passagem ao radiador e ventoinha gira
    [1260, 1460, 2.6],                                              // 7 Recarregar: correia gira alternador e corrente volta à bateria
    [1460, 1660, 2.6],                                              // 8 Desacoplar: volante gira, embreagem afasta e entrada do câmbio para
    [1660, 1860, 2.6],                                              // 9 Acoplar: embreagem encosta no volante e transmite rotação ao câmbio
    [1860, 2140, 2.8],                                              // 10 Chegar às rodas: câmbio e diferencial giram os dois semieixos
  ]
  const [a, b, duration] = windows[index]
  const start = offset + a
  return {
    start,
    end: offset + b,
    duration,
    entrySpeed: Math.max(45, Math.abs(position - start) / 1.15),
  }
}

export function gearboxClip(index: number, offset: number, position: number): CycleClip {
  const windows: readonly [number, number, number][] = [
    [0, 220, 2.6],     // 0 Ponto morto (Neutro)
    [220, 440, 2.8],   // 1 Troca de marcha (Embreagem + sincronizador)
    [440, 720, 2.6],   // 2 1ª marcha (3,73:1)
    [720, 1000, 2.6],  // 3 2ª marcha (2,05:1)
    [1000, 1280, 2.6], // 4 3ª marcha (1,39:1)
    [1280, 1560, 2.6], // 5 4ª marcha (1,03:1)
    [1560, 1840, 2.6], // 6 5ª marcha (0,79:1 · sobremarcha)
    [1840, 2140, 2.8], // 7 Marcha à ré (-3,55:1 · engrenagem intermediária)
  ]
  const [a, b, duration] = windows[index]
  const start = offset + a
  return {
    start,
    end: offset + b,
    duration,
    entrySpeed: Math.max(45, Math.abs(position - start) / 1.15),
  }
}

export function clipProgress(clip: CycleClip, angle: number) {
  const span = clip.end - clip.start
  if (span <= 0) return 0
  return Math.max(0, Math.min(1, (angle - clip.start) / span))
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
  const duration = clip.duration ?? 1.6
  return { angle: Math.min(clip.end, from + (clip.end - clip.start) * seconds / duration), entering: false, from }
}
