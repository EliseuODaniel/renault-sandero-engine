import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { CameraView } from '../view'

const aspectScale = (aspect: number) => Math.max(1, 1.04 / aspect)

const cameraVectors = {
  studio: new T.Vector3(-.36, .266, .72),
  front: new T.Vector3(0, .075, .80),
  top: new T.Vector3(0, .85, .0001),
  timing: new T.Vector3(-.78, .16, .23),
  exhaust: new T.Vector3(.29, .245, -.77),
  fuel: new T.Vector3(-.58, .48, .43),
  chamber: new T.Vector3(0, -.035, .80),
  vehicle: new T.Vector3(-.94, .91, .47),
  cockpit: new T.Vector3(.08, .22, -.62),
}

export function makeCamera(canvas: HTMLCanvasElement) {
  const camera = new T.PerspectiveCamera(34, 1, .008, 24)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = .08
  controls.rotateSpeed = .78
  controls.enablePan = true
  controls.screenSpacePanning = true
  controls.panSpeed = .85
  controls.minDistance = .08
  controls.maxDistance = 8.5
  controls.minPolarAngle = .04
  controls.maxPolarAngle = Math.PI * .92
  controls.zoomSpeed = .95
  controls.zoomToCursor = true
  controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN }
  controls.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN }
  controls.target.set(0, .102, 0)
  camera.position.copy(controls.target).add(cameraVectors.studio)
  controls.update()

  const aim = controls.target.clone()
  const destination = camera.position.clone()
  let transitioning = false
  const transitionListeners = new Set<(completed: boolean) => void>()
  const finishTransition = (completed: boolean) => {
    if (!transitioning) return
    transitioning = false
    for (const listener of [...transitionListeners]) {
      listener(completed)
    }
  }
  const cancel = () => { finishTransition(false) }
  controls.addEventListener('start', cancel)
  const direction = new T.Vector3()
  const lateral = new T.Vector3()
  const screenUp = new T.Vector3()
  const displacement = new T.Vector3()
  const attitude = new T.Euler(0, 0, 0, 'YXZ')

  return {
    camera, controls,
    isTransitioning() {
      return transitioning
    },
    cancelTransition() {
      cancel()
    },
    onTransitionEnd(listener: (completed: boolean) => void) {
      transitionListeners.add(listener)
      return () => { transitionListeners.delete(listener) }
    },
    look(yaw: number, pitch: number) {
      cancel()
      attitude.setFromQuaternion(camera.quaternion)
      attitude.y += yaw
      const limit = Math.PI / 2 - .008
      attitude.x = T.MathUtils.clamp(attitude.x + pitch, -limit, limit)
      attitude.z = 0
      const distance = controls.getDistance()
      camera.quaternion.setFromEuler(attitude)
      direction.set(0, 0, -1).applyQuaternion(camera.quaternion)
      controls.target.copy(camera.position).addScaledVector(direction, distance)
      controls.update()
    },
    travel(forward: number, sideways = 0, vertical = 0, fraction = 1) {
      cancel()
      camera.getWorldDirection(direction)
      direction.y = 0
      if (direction.lengthSq() < 1e-6) {
        direction.set(0, 0, -1).applyQuaternion(camera.quaternion)
        direction.y = 0
      }
      if (direction.lengthSq() < 1e-6) {
        direction.set(0, 0, -1)
      } else {
        direction.normalize()
      }
      lateral.crossVectors(direction, camera.up).normalize()
      displacement.copy(direction).multiplyScalar(forward).addScaledVector(lateral, sideways)
      screenUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
      displacement.addScaledVector(screenUp, vertical)
      displacement.clampLength(0, 1).multiplyScalar(T.MathUtils.clamp(controls.getDistance() * .07, .008, .25) * fraction)
      camera.position.add(displacement)
      controls.target.add(displacement)
      controls.update()
    },
    frame(view: CameraView, scale = 1, center = new T.Vector3(0, .102, 0), immediate = false) {
      if (transitioning) finishTransition(false)
      aim.copy(center)
      destination.copy(aim).addScaledVector(cameraVectors[view], scale * aspectScale(camera.aspect))
      if (immediate) {
        camera.position.copy(destination)
        controls.target.copy(aim)
        controls.update()
        transitioning = false
        return
      }
      transitioning = true
    },
    focusAt(center: readonly [number, number, number], dir: readonly [number, number, number], distance: number, immediate = false) {
      if (transitioning) finishTransition(false)
      aim.set(center[0], center[1], center[2])
      direction.set(dir[0], dir[1], dir[2]).normalize()
      destination.copy(aim).addScaledVector(direction, distance * aspectScale(camera.aspect))
      if (immediate) {
        camera.position.copy(destination)
        controls.target.copy(aim)
        controls.update()
        transitioning = false
        return
      }
      transitioning = true
    },
    resize(aspect: number) {
      const ratio = aspectScale(aspect) / aspectScale(camera.aspect)
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target)
      destination.sub(aim).multiplyScalar(ratio).add(aim)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    },
    focus(box: T.Box3, view: CameraView, distanceFactor = 3.7) {
      const sphere = box.getBoundingSphere(new T.Sphere())
      if (sphere.radius < 0) return
      const distance = Math.max(.14, sphere.radius * distanceFactor)
      this.frame(view, distance / cameraVectors[view].length(), sphere.center)
    },
    update(dt: number) {
      if (!transitioning) {
        controls.update()
        return
      }
      const t = 1 - Math.exp(-dt * 7)
      camera.position.lerp(destination, t)
      controls.target.lerp(aim, t)
      if (camera.position.distanceToSquared(destination) + controls.target.distanceToSquared(aim) < .000001) {
        camera.position.copy(destination)
        controls.target.copy(aim)
        finishTransition(true)
      }
      controls.update()
      return transitioning
    },
  }
}
