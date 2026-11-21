import * as T from 'three'
import { expect, it } from 'vitest'
import { engineState } from '../engine/kinematics/mechanism'
import { cylinderIds, cylinderX, dimensions, specification } from '../engine/specifications/b4d'
import { burnDuration, defaultTiming, firingAngle } from '../engine/timing/cycle'
import { createGases } from '../scene/effects/gases'
import type { SceneOptions } from '../scene/view'

it('substitui a mistura pela chama e depois por gases neutros em cada cilindro', () => {
  const scene = new T.Scene()
  const gases = createGases(scene)
  const cloud = scene.getObjectByName('cylinder-gases') as T.Points
  const sparks = scene.children.filter(child => child instanceof T.Line)
  const positions = cloud.geometry.getAttribute('position')
  const colors = cloud.geometry.getAttribute('aColor')
  const options: SceneOptions = { mode: 'combustion', cylinder: 1, opacity: .26, explosion: 0,
    selected: '', labels: false, quality: 'auto', particles: 1, camera: 'front', cameraRevision: 0, vehicleView: 'overview', vehicleScope: false }
  for (const id of cylinderIds) {
    for (const age of [-1, 1, burnDuration / 2, burnDuration]) {
      const state = engineState(firingAngle(id) - defaultTiming.advance + age, defaultTiming)
      gases.update(state, defaultTiming, { ...options, cylinder: id }, 1)
      expect(sparks.filter(spark => spark.visible)).toEqual(age === 1 ? [sparks[id - 1]] : [])
      const crown = state.cylinders[id - 1].pinY + dimensions.crownAbovePin
      expect(cloud.geometry.drawRange.count).toBeGreaterThan(0)
      for (let i = 0; i < cloud.geometry.drawRange.count; i++) {
        const red = colors.getX(i), green = colors.getY(i), blue = colors.getZ(i)
        if (age < 0) expect(blue).toBeGreaterThan(red)
        else if (age < burnDuration) {
          expect(red).toBeGreaterThan(blue)
          expect(positions.getY(i)).toBeGreaterThan(crown)
          expect(Math.hypot(positions.getX(i) - cylinderX(id), positions.getZ(i))).toBeLessThan(specification.bore / 2)
        } else {
          expect(red).toBeCloseTo(green, 5)
          expect(red).toBeCloseTo(blue, 1)
        }
      }
    }
  }
})
