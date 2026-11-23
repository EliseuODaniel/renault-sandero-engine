import { expect, it } from 'vitest'
import { Points, Scene } from 'three'
import { createCurrent } from '../scene/effects/current'
import { batteryCables } from '../engine/components/vehicle'
import { advanceClip, cycleClip } from '../engine/cycle-playback'
import { defaultTiming } from '../engine/timing/cycle'

it('repete cada etapa no cilindro escolhido e percorre a distância até a próxima', () => {
  const offset = 240
  for (let i = 0; i < 9; i++) {
    const clip = cycleClip(i, defaultTiming, offset, 0)
    expect(clip.start).toBe(cycleClip(i, defaultTiming, 0, 0).start + offset)
    expect(advanceClip(clip, 0, .1, true).angle).toBeLessThan(clip.start)
    const entry = advanceClip(clip, 0, 2, true)
    expect(entry.angle).toBe(clip.start)
    expect(advanceClip(clip, entry.angle, 2, false).angle).toBe(clip.end)
    const replay = advanceClip(clip, clip.end, .1, false)
    expect(replay.from).toBe(clip.start)
    expect(replay.angle).toBeGreaterThan(clip.start)
    expect(replay.angle).toBeLessThan(clip.end)
  }
})

it('mostra o sentido da corrente na partida e na recarga e move os pontos sobre os cabos', () => {
  const scene = new Scene()
  const update = createCurrent(scene)
  const circuit = scene.children[0]
  const visibleDots = () => circuit.children.filter((node): node is Points => node instanceof Points && node.visible)
  const firstPoint = (cloud: Points) => Array.from(cloud.geometry.getAttribute('position').array.slice(0, 3))
  update('start', 0)
  expect(visibleDots()).toHaveLength(3)
  const start = firstPoint(visibleDots()[0])
  start.forEach((v,i) => expect(v).toBeCloseTo(batteryCables.starter[0][i]))
  update('start', 20)
  expect(firstPoint(visibleDots()[0])).not.toEqual(start)
  update('charge', 0)
  expect(visibleDots()).toHaveLength(4)
  firstPoint(visibleDots()[0]).forEach((v,i) => expect(v).toBeCloseTo(batteryCables.alternator.at(-1)![i]))
  update(undefined, 0)
  expect(circuit.visible).toBe(false)
})
