import * as T from 'three'
import type { CameraFocus } from '../view'
import type { makeCamera } from './orbit'

export type CameraRig = ReturnType<typeof makeCamera>

export type CameraDirector = {
  fitToBox(
    box: T.Box3,
    direction?: readonly [number, number, number],
    padding?: number,
    immediate?: boolean,
  ): Promise<boolean>
  flyTo(focus: CameraFocus, immediate?: boolean): Promise<boolean>
  cancel(): void
}

const DEFAULT_DIRECTION: readonly [number, number, number] = [-0.36, 0.266, 0.72]

export function createCameraDirector(rig: CameraRig): CameraDirector {
  const sphere = new T.Sphere()
  const fallbackDir = new T.Vector3()
  let activeCleanup: (() => void) | null = null
  let activeResolve: ((completed: boolean) => void) | null = null

  const settleActive = (completed: boolean) => {
    const cleanup = activeCleanup
    const resolve = activeResolve
    activeCleanup = null
    activeResolve = null
    cleanup?.()
    resolve?.(completed)
  }

  const cancel = () => {
    rig.cancelTransition()
    settleActive(false)
  }

  const flyTo = (focus: CameraFocus, immediate = false): Promise<boolean> => {
    settleActive(false)

    if (immediate) {
      rig.focusAt(focus.target, focus.direction, focus.distance, true)
      return Promise.resolve(true)
    }

    return new Promise<boolean>(resolve => {
      rig.focusAt(focus.target, focus.direction, focus.distance, false)
      if (!rig.isTransitioning()) {
        resolve(true)
        return
      }
      activeResolve = resolve
      activeCleanup = rig.onTransitionEnd(completed => {
        settleActive(completed)
      })
    })
  }

  const fitToBox = (
    box: T.Box3,
    direction?: readonly [number, number, number],
    padding = 1.25,
    immediate = false,
  ): Promise<boolean> => {
    if (box.isEmpty()) {
      return Promise.resolve(false)
    }

    box.getBoundingSphere(sphere)
    if (sphere.radius <= 0) {
      return Promise.resolve(false)
    }

    let dir: readonly [number, number, number]
    if (direction) {
      dir = direction
    } else {
      fallbackDir.copy(rig.camera.position).sub(rig.controls.target)
      if (fallbackDir.lengthSq() > 1e-6) {
        fallbackDir.normalize()
        dir = [fallbackDir.x, fallbackDir.y, fallbackDir.z]
      } else {
        dir = DEFAULT_DIRECTION
      }
    }

    const vFov = T.MathUtils.degToRad(rig.camera.fov)
    const aspect = Math.max(0.5, rig.camera.aspect || 1)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const halfMinFov = Math.max(0.15, Math.min(vFov, hFov) / 2)
    const rawDistance = (sphere.radius / Math.sin(halfMinFov)) * padding
    const minDist = Math.max(0.14, rig.controls.minDistance * 1.4)
    const maxDist = Math.max(minDist, rig.controls.maxDistance)
    const distance = T.MathUtils.clamp(rawDistance, minDist, maxDist)

    return flyTo(
      {
        target: [sphere.center.x, sphere.center.y, sphere.center.z],
        direction: dir,
        distance,
      },
      immediate,
    )
  }

  return {
    fitToBox,
    flyTo,
    cancel,
  }
}
